import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { readSchoolDepts } from "../seed-refs.js";

export const schools = [...readSchoolDepts().keys(), "ust"];
export const kinds = [
  "prospectus",
  "schedule",
  "department",
  "index",
  "exam-slots",
  "registration",
  "paper",
  "answer",
  "objection",
  "minimum",
] as const;
export type Kind = (typeof kinds)[number];
export type Page = { url: string; verified: boolean; hosts?: string[]; blocked?: string };
export type Snapshot = {
  path: string;
  sha256: string;
  size: number;
  pages: number;
  method: "local" | "fetch" | "import";
  url?: string;
  page?: string;
  obtained_at?: string;
};
export type Entry = {
  year: number;
  season?: "exam" | "recommended" | "in_service";
  kind: Kind;
  id?: string;
  page?: string;
  label?: string;
  url?: string;
  verified: boolean;
  due?: string;
  papers?: string[];
  current?: Snapshot;
  candidate?: Snapshot;
  previous_sha256?: string;
};
export type Catalog = { school: string; pages: Record<string, Page>; files: Entry[] };

export function destination(school: string, e: Entry) {
  const base = [e.year, school, e.season === "exam" ? undefined : e.season]
    .filter(Boolean)
    .join("/");
  switch (e.kind) {
    case "department":
      return "admissions/" + base + "/departments/" + e.id + ".pdf";
    case "index":
      return "admissions/" + base + "/departments/index.pdf";
    case "registration":
      return "admission-stats/" + base + "/registration.pdf";
    case "answer":
    case "objection":
      return "official-after-solving/" + base + "/" + e.kind + "-" + e.id + ".pdf";
    case "paper":
      return "paper-originals/" + base + "/" + e.id + ".pdf";
    case "minimum":
      return "minimum-scores/" + base + "/" + e.id + ".pdf";
    default:
      return "admissions/" + base + "/" + e.kind + ".pdf";
  }
}

export function candidatePath(target: string, sha: string) {
  return target.slice(0, -4) + ".candidate-" + sha + ".pdf";
}

export function approved(url: string, page: Page) {
  const u = new URL(url);
  assert(
    u.protocol === "https:" && !u.username && !u.password,
    "Expected HTTPS without credentials",
  );
  assert(
    u.host === new URL(page.url).host || page.hosts?.includes(u.host),
    "Host not listed: " + u.host,
  );
  return u;
}

function fields(value: object, names: string) {
  for (const k of Object.keys(value)) assert(names.split(" ").includes(k), "Unknown field: " + k);
}
const sha = /^[a-f0-9]{64}$/;
const safe = /^(?!(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$)[a-z0-9][a-z0-9_-]{0,63}$/i;
export function validate(c: Catalog, school: string) {
  fields(c, "school pages files");
  assert(schools.includes(school) && school === c.school, "Invalid school or file name");
  assert(
    c.pages && typeof c.pages === "object" && !Array.isArray(c.pages) && Array.isArray(c.files),
    "Expected pages and files",
  );
  for (const [key, p] of Object.entries(c.pages)) {
    fields(p, "url verified hosts blocked");
    assert(
      safe.test(key) && typeof p.verified === "boolean" && typeof p.url === "string",
      "Invalid page " + key,
    );
    assert(
      p.blocked === undefined || (typeof p.blocked === "string" && p.blocked.length > 0),
      "Invalid blocked",
    );
    assert(
      p.hosts === undefined ||
        (Array.isArray(p.hosts) &&
          p.hosts.every((h) => typeof h === "string" && new URL("https://" + h).host === h)),
      "Invalid hosts",
    );
    approved(p.url, p);
  }
  const paths = new Set<string>();
  for (const e of c.files) {
    fields(
      e,
      "year season kind id page label url verified due papers current candidate previous_sha256",
    );
    assert(
      Number.isInteger(e.year) &&
        e.year >= 1900 &&
        e.year <= 2200 &&
        kinds.includes(e.kind) &&
        typeof e.verified === "boolean",
      "Invalid year, kind or verified",
    );
    assert(
      e.season === undefined || ["exam", "recommended", "in_service"].includes(e.season),
      "Invalid season",
    );
    const multi = ["department", "paper", "answer", "objection", "minimum"].includes(e.kind);
    assert(
      multi ? typeof e.id === "string" && safe.test(e.id) : e.id === undefined,
      "Invalid id: " + e.id,
    );
    if (e.verified)
      assert(e.page && (e.url || e.label), "Verified files require a page and a URL or label");
    if (e.id === "pending")
      assert(!e.current && !e.candidate && !e.verified, "Replace pending with a stable id");
    if (e.kind === "department") assert(e.id!.toLowerCase() !== "index", "Reserved id");
    if (e.papers !== undefined)
      assert(
        e.kind === "paper" &&
          Array.isArray(e.papers) &&
          e.papers.every((p) => typeof p === "string" && safe.test(p)),
        "Invalid papers",
      );
    const target = destination(school, e);
    assert(!paths.has(target.toLowerCase()), "Duplicate: " + target);
    paths.add(target.toLowerCase());
    if (e.due !== undefined)
      assert(
        typeof e.due === "string" &&
          /^\d{4}-\d\d-\d\d$/.test(e.due) &&
          new Date(e.due).toISOString().slice(0, 10) === e.due,
        "Invalid due date",
      );
    if (e.page !== undefined)
      assert(
        typeof e.page === "string" && Object.hasOwn(c.pages, e.page),
        "Unknown page: " + e.page,
      );
    if (e.label !== undefined)
      assert(
        e.page && typeof e.label === "string" && e.label.trim() && !e.url,
        "Invalid link label",
      );
    if (e.url !== undefined) {
      assert(typeof e.url === "string" && e.page, "URL requires a page");
      approved(e.url, c.pages[e.page]!);
    }
    if (e.previous_sha256 !== undefined)
      assert(
        typeof e.previous_sha256 === "string" && sha.test(e.previous_sha256),
        "Invalid previous_sha256",
      );
    for (const version of ["current", "candidate"] as const) {
      const s = e[version];
      if (s === undefined) continue;
      fields(s, "path sha256 size pages method url page obtained_at");
      assert(
        typeof s.sha256 === "string" &&
          sha.test(s.sha256) &&
          Number.isSafeInteger(s.size) &&
          s.size > 0 &&
          Number.isSafeInteger(s.pages) &&
          s.pages > 0,
        "Invalid metadata: " + target,
      );
      assert(
        s.path === (version === "current" ? target : candidatePath(target, s.sha256)),
        "Unexpected path: " + s.path,
      );
      if (version === "candidate")
        assert(e.current && e.current.sha256 !== s.sha256, "Invalid candidate");
      if (s.method !== "local") {
        assert(
          ["fetch", "import"].includes(s.method) &&
            s.url &&
            s.page &&
            s.obtained_at &&
            Number.isFinite(Date.parse(s.obtained_at)),
          "Missing provenance: " + target,
        );
      }
      for (const url of [s.url, s.page])
        if (url !== undefined) approved(url, { url, verified: false });
    }
  }
  return c;
}
export function readCatalog(file: string, school: string) {
  return validate(parse(readFileSync(file, "utf8"), { maxAliasCount: 0 }) as Catalog, school);
}
