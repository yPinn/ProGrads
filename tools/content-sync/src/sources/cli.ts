import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { parseArgs } from "node:util";
import { resolveRoot } from "../validate/runner.js";
import {
  approved,
  destination,
  kinds,
  readCatalog,
  schools,
  validate,
  type Entry,
  type Catalog,
} from "./model.js";
import { Reader, links, ntuCode, maxBytes } from "./http.js";
import { inside, save, accept, record, verify, inspect, digest } from "./store.js";

const usage =
  "Usage: check-sources <content-dir> [--online] [--school slug] [--year YYYY] [--kind kind] [--season exam|recommended|in_service] [--id id] [--json] | fetch-sources <content-dir> --school slug --year YYYY [--accept SHA256 | --all-departments] | import-source <content-dir> --school slug --year YYYY --kind kind [--id id] --file path [--url URL]";
const string = { type: "string" } as const;
const bool = { type: "boolean" } as const;
const {
  positionals: [action, dir, ...extra],
  values: v,
} = parseArgs({
  allowPositionals: true,
  options: {
    school: string,
    year: string,
    season: string,
    kind: string,
    id: string,
    online: bool,
    json: bool,
    file: string,
    url: string,
    accept: string,
    "all-departments": bool,
  },
});
const rows: { status: string; item: string; detail?: string }[] = [];
function report(status: string, item: string, detail?: string) {
  rows.push({ status, item, detail });
  if (!v.json) process.stdout.write([status, item, detail].filter(Boolean).join(" ") + "\n");
}
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(new Date());
const reader = new Reader();
const preview = action === "check";
function matches(e: Entry) {
  return (
    (!v.year || e.year === Number(v.year)) &&
    (!v.kind || e.kind === v.kind) &&
    (!v.id || v.id === e.id) &&
    (!v.season || (e.season ?? "exam") === v.season)
  );
}
function missing(root: string, c: Catalog) {
  const base = inside(root, "admissions");
  if (!existsSync(base)) return;
  for (const year of readdirSync(base).filter((y) => /^\d{4}$/.test(y))) {
    for (const season of ["exam", "recommended", "in_service"] as const) {
      const folder =
        "admissions/" + year + "/" + c.school + (season === "exam" ? "" : "/" + season);
      if (!existsSync(inside(root, folder))) continue;
      const e: Entry = { year: Number(year), season, kind: "registration", verified: false };
      const stats = destination(c.school, e);
      if (
        matches(e) &&
        existsSync(inside(root, folder + "/departments.yml")) &&
        !existsSync(inside(root, stats.replace(".pdf", ".yml")))
      ) {
        report(existsSync(inside(root, stats)) ? "needs-yaml" : "missing-registration", stats);
      }
    }
  }
}
const pages = new Map<string, Promise<Map<string, string>>>();
function scan(c: Catalog, key: string) {
  const p = c.pages[key]!;
  const cacheKey = c.school + "/" + key;
  if (!pages.has(cacheKey)) {
    pages.set(
      cacheKey,
      reader.get(p, p.url, true).then((doc) => links(doc, p)),
    );
  }
  return pages.get(cacheKey)!;
}

async function expandDepartments(c: Catalog) {
  assert(
    action === "fetch" &&
      v.school === "ntu" &&
      v.season === "exam" &&
      v.kind === "department" &&
      !v.id &&
      !v.accept,
    usage,
  );

  assert(c.pages.departments?.verified, "Missing verified NTU directory");
  const list = await scan(c, "departments");
  const seen = new Map<string, string>();
  for (const [url, label] of list) {
    const id = ntuCode(url, Number(v.year));
    if (!id) continue;
    assert(
      !seen.has(id) && label.split(/\s+/).some((word) => word === id || word === "◆" + id),
      "Check duplicate or ambiguous department " + id,
    );
    seen.set(id, url);
  }
  assert(seen.size, "No department links for requested year");
  for (const [id, url] of seen) {
    if (!c.files.some((e) => matches(e) && e.id === id))
      c.files.push({
        year: Number(v.year),
        kind: "department",
        page: "departments",
        id,
        url,
        verified: true,
      });
  }
  validate(c, c.school);
}
async function discover(root: string, c: Catalog) {
  missing(root, c);
  const known = new Set(
    [
      ...Object.values(c.pages).map((p) => p.url),
      ...c.files.flatMap((e) => [e.url, e.current?.url, e.candidate?.url]),
    ]
      .filter((u): u is string => !!u)
      .map((u) => new URL(u).href),
  );
  for (const [key, p] of Object.entries(c.pages)) {
    const id = c.school + "/" + key;
    if (p.blocked) {
      report("blocked", id, p.blocked);
      continue;
    }
    if (!p.verified) {
      report("unverified", id, p.url);
      continue;
    }
    if (!v.online || (v.kind && !c.files.some((e) => matches(e) && e.page === key))) continue;
    try {
      const seen = await scan(c, key);
      if (!seen.size) report("manual", id, p.url);
      for (const [url, label] of seen)
        if (!known.has(url)) {
          const code = c.school === "ntu" ? ntuCode(url, Number(v.year)) : undefined;
          report(
            code ? "new-department" : "unlisted",
            id,
            code ? code + " " + url : url + " " + label.slice(0, 100).replace(/\p{Cc}/gu, ""),
          );
        }
    } catch (err) {
      fail(id, err);
    }
  }
}
// A school-wide download can take minutes. Do not overwrite a concurrent edit.
const versions = new Map<string, string>();
function assertUnchanged(file: string) {
  assert(
    versions.get(file) === digest(readFileSync(file)),
    "Source list edited during download. Rerun: " + file,
  );
}
function persist(file: string, c: Catalog) {
  assertUnchanged(file);
  save(file, c);
  versions.set(file, digest(readFileSync(file)));
}
async function processEntry(root: string, c: Catalog, e: Entry) {
  const target = destination(c.school, e);
  const catalog = inside(root, "sources/" + c.school + ".yml");
  const p = e.page ? c.pages[e.page] : undefined;
  try {
    if (!preview) assertUnchanged(catalog);
    if (v.accept) {
      accept(root, e, v.accept);
      persist(catalog, c);
      report("accepted", target, v.accept);
      return;
    }
    if (e.current) verify(root, e.current);
    if (e.candidate) {
      verify(root, e.candidate);
      report("candidate", target, e.candidate.sha256);
    }
    if (e.id === "pending") {
      assert(action !== "import", "Replace pending with a stable id before import");
      report("manual", c.school + "/" + e.year + "/" + e.kind, p?.url);
      return;
    }
    if (action === "import") {
      assert(p, "Register a publication page before importing");
      assert(v.url || e.url, "Specify --url for the manually downloaded file");
      const url = approved(v.url ?? e.url!, p).href;
      const input = resolveRoot(v.file!);
      assert(statSync(input).size <= maxBytes, "File too large");
      const bytes = readFileSync(input);
      const source = {
        method: "import" as const,
        page: p.url,
        url,
        obtained_at: new Date().toISOString(),
      };
      if (!e.current && existsSync(inside(root, target))) {
        const meta = inspect(bytes);
        verify(root, { ...meta, ...source, path: target });
        e.current = { ...meta, ...source, path: target };
        report("registered", target);
      } else report(record(root, c, e, bytes, source), target);
      if (!e.url && !e.label) e.url = url;
      persist(catalog, c);
      return;
    }
    if (e.due && e.due > today && !e.current) return;
    if (!e.current)
      report(existsSync(inside(root, target)) ? "unrecorded" : "missing", target, p?.url);
    else if (preview) report("local", target, e.current.sha256);
    if (!e.verified) report("unverified", target, p?.url);
    if (e.due && e.due > today) return;
    if (preview && !v.online) return;
    if (!p || !e.verified || !p.verified || p.blocked || (!e.url && !e.label)) {
      report(p?.blocked ? "blocked" : "manual", target, p?.url);
      return;
    }
    let url = e.url;
    if (e.label) {
      const matches = [...(await scan(c, e.page!))].filter(([, label]) => label === e.label);
      assert(matches.length === 1, "Expected one matching link on " + p.url);
      url = matches[0]![0];
    }
    if (c.school === "ntu" && e.kind === "department") {
      const list = await scan(c, e.page!);
      assert(
        ntuCode(url!, e.year) === e.id && list.has(new URL(url!).href),
        "Not listed for this year: " + p.url,
      );
    }
    const doc = await reader.get(p, url!);
    if (!preview) assertUnchanged(catalog);
    const result = record(
      root,
      c,
      e,
      doc.bytes,
      { url: doc.url, page: p.url, method: "fetch", obtained_at: new Date().toISOString() },
      preview,
    );
    if (!preview && result !== "unchanged") persist(catalog, c);
    report(result.split(" ")[0]!, target, result.split(" ")[1]);
  } catch (err) {
    fail(target, err);
  }
}
async function run() {
  assert(dir && !extra.length && ["check", "fetch", "import"].includes(action ?? ""), usage);
  assert(!Object.values(v).includes(""), usage);
  assert(!v.school || schools.includes(v.school), usage);
  assert(!v.kind || kinds.some((k) => k === v.kind), usage);
  assert(!v.season || ["exam", "recommended", "in_service"].includes(v.season), usage);
  assert(!v.year || /^\d{4}$/.test(v.year), usage);
  assert(preview || (v.school && v.year), usage);
  assert(!v.accept || (action === "fetch" && v.kind && /^[a-f0-9]{64}$/.test(v.accept)), usage);
  assert(action === "import" ? v.file && v.kind : !v.file && !v.url, usage);
  const root = realpathSync(resolveRoot(dir));
  if (!preview) {
    assert(
      /^\*\.pdf\s+filter=lfs/m.test(readFileSync(inside(root, ".gitattributes"), "utf8")) &&
        existsSync(inside(root, "admissions")),
      "Expected private LFS content checkout",
    );
    v.season ??= "exam";
  }
  const catalogs = (v.school ? [v.school] : schools).map((s) => {
    const file = inside(root, "sources/" + s + ".yml");
    versions.set(file, digest(readFileSync(file)));
    return readCatalog(file, s);
  });
  if (v["all-departments"]) await expandDepartments(catalogs[0]!);
  const queue = catalogs.flatMap((c) => c.files.filter(matches).map((e) => ({ c, e })));
  if (!preview || v.id || v.year)
    assert(queue.length, "No matching entry. Check school, year, season, kind and id");
  if (v.accept || action === "import")
    assert(queue.length === 1, "Select exactly one entry with --id");
  for (const { c, e } of queue
    .filter(({ e }) => e.due && !e.current)
    .sort((a, b) => a.e.due!.localeCompare(b.e.due!))) {
    report(e.due! <= today ? "due" : "upcoming", e.due!, destination(c.school, e));
  }
  if (preview) for (const c of catalogs) await discover(root, c);
  for (const { c, e } of queue) await processEntry(root, c, e);
  if (v.json) process.stdout.write(JSON.stringify(rows, null, 2) + "\n");
}
function fail(item: string, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  report(
    /HTTP (404|410)/.test(message)
      ? "removed"
      : /HTTP|login|Blocked|Host not listed/.test(message)
        ? "blocked"
        : "error",
    item,
    message,
  );
  process.exitCode = 1;
}
run().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
