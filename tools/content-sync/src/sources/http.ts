import { setTimeout as sleep } from "node:timers/promises";
import { approved, type Page } from "./model.js";

export const maxBytes = 100 * 1024 * 1024;
export type Download = { bytes: Buffer; url: string };
export class Reader {
  private next = new Map<string, number>();
  private stopped = new Set<string>();
  constructor(
    private request = fetch,
    private wait: (ms: number) => Promise<void> = sleep,
    private clock = Date.now,
  ) {}
  // Callers process the queue serially, including redirect hops and retries.
  async get(page: Page, start: string, html = false): Promise<Download> {
    if (page.blocked) throw new Error("Blocked: " + page.blocked);
    let u = approved(start, page);
    let retries = 0;
    for (let hops = 0; hops < 6; hops++) {
      const host = u.hostname;
      if (this.stopped.has(host)) throw new Error("Blocked for this run: " + host);
      const delay = (this.next.get(host) ?? 0) - this.clock();
      if (delay > 0) await this.wait(delay);
      this.next.set(host, this.clock() + 5000);
      const res = await this.request(u, {
        redirect: "manual",
        signal: AbortSignal.timeout(45000),
        headers: { "User-Agent": "ProGrads-SourceCheck/1.0" },
      }).catch((err: unknown) => {
        this.stopped.add(host);
        throw err;
      });
      const retry = res.headers.get("retry-after");
      const until =
        retry && /^\d+$/.test(retry)
          ? this.clock() + Number(retry) * 1000
          : Date.parse(retry ?? "");
      if (until > this.clock() + 120000) this.stopped.add(host);
      else if (until > this.next.get(host)!) this.next.set(host, until);
      if (res.status !== 200) {
        await res.body?.cancel();
        const location = res.headers.get("location");
        if ([301, 302, 303, 307, 308].includes(res.status) && location) {
          const target = new URL(location, u);
          if (/\b(login|signin|captcha|sso)\b/i.test(target.pathname)) {
            this.stopped.add(host);
            throw new Error("Login or challenge");
          }
          u = approved(target.href, page);
          continue;
        }
        if ([502, 503, 504].includes(res.status) && retries++ === 0 && !this.stopped.has(host))
          continue;
        if (![404, 410].includes(res.status)) this.stopped.add(host);
        throw new Error("HTTP " + res.status + (retry ? " Retry-After " + retry : ""));
      }
      const limit = html ? 5 * 1024 * 1024 : maxBytes;
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (!res.body) throw new Error("Empty response");
      const reader = res.body.getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > limit) {
          await reader.cancel();
          throw new Error("Response too large");
        }
        chunks.push(value);
      }
      const bytes = Buffer.concat(chunks);
      const head = bytes.subarray(0, html ? limit : 65536).toString();
      if (
        (!html && !head.startsWith("%PDF-")) ||
        (html &&
          (/<input\b[^>]*type\s*=\s*["']?password|<title[^>]*>[^<]*(?:登入|login|captcha|access denied|just a moment)|cf-chl-|g-recaptcha|h-captcha|請完成驗證|<title[^>]*>[^<]*驗證碼/i.test(
            head,
          ) ||
            !/<(?:a\b|html\b)/i.test(head)))
      ) {
        this.stopped.add(host);
        throw new Error("Unexpected response or login/challenge; check manually");
      }
      return { bytes, url: u.href };
    }
    throw new Error("Too many redirects");
  }
}
export function links(doc: Download, page: Page) {
  const found = new Map<string, string>();
  const html = doc.bytes
    .toString()
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  for (const m of html.matchAll(
    /<a\b[^>]*?\shref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi,
  )) {
    const href = (m[1] ?? m[2] ?? m[3]!).replace(/&amp;/gi, "&");
    try {
      const u = approved(new URL(href, doc.url).href, page);
      u.hash = "";
      const label = m[4]!
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;|&#160;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (
        /\.pdf(?:$|\?)|簡章|人數|名額|考古題|試題|答案|疑義|最低錄取|分數|日程|節次|分則|下\s*載/i.test(
          u.href + " " + label,
        ) ||
        /\.pdf$/i.test(u.pathname)
      ) {
        // A page may link one file twice. The first label is the dated news item.
        if (!found.has(u.href)) found.set(u.href, label);
      }
    } catch {
      continue;
    }
  }
  return found;
}

// Only take a code from NTU's current-year department directory, never a remote file name.
export function ntuCode(url: string, year: number) {
  const u = new URL(url);
  const match = /^\/grab\/Brochure\/(\d{3})\/([0-9A-Z]\d{2})\.pdf$/i.exec(u.pathname);
  if (u.host === "exam.aca.ntu.edu.tw" && match?.[1] === String(year - 1911))
    return match[2]!.toUpperCase();
  return undefined;
}
