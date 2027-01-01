import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import { isIP } from "node:net";

const digest = (value: string) => createHash("sha256").update(value).digest();

// The IP to count a request against. While rendering a page, the web server calls the API from an
// address shared by every Cloudflare Worker, so it passes the visitor's IP along. Anyone can send
// that header; it only counts together with the key that the web server and the API share.
export function visitorIp(
  req: { ip: string; headers: IncomingHttpHeaders },
  webServerKey: string | undefined,
): string {
  const key = req.headers["x-web-server-key"];
  const ip = req.headers["x-visitor-ip"];
  if (!webServerKey || typeof key !== "string" || typeof ip !== "string" || !isIP(ip)) {
    return req.ip;
  }
  return timingSafeEqual(digest(key), digest(webServerKey)) ? ip : req.ip;
}
