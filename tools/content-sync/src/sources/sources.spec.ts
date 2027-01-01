import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { Reader, links, ntuCode } from "./http.js";
import { validate, readCatalog, destination, type Entry, type Catalog } from "./model.js";
import { accept, record, verify, save, inside } from "./store.js";

const page = { url: "https://unit.example/index", verified: true };
const url = "https://unit.example/file.pdf";
function catalog(): Catalog {
  return {
    school: "ntu",
    pages: { main: page },
    files: [{ year: 2027, kind: "prospectus", page: "main", url, verified: true }],
  };
}
function temp(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), "sources-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  return root;
}
function pdf(version: number) {
  let s = "%PDF-1.4\n%" + version + "\n";
  const offsets = ["0000000000 65535 f "];
  for (const body of [
    "/Type /Catalog /Pages 2 0 R",
    "/Type /Pages /Kids [3 0 R] /Count 1",
    "/Type /Page /Parent 2 0 R /MediaBox [0 0 5 5]",
  ]) {
    const id = offsets.length;
    offsets.push(String(s.length).padStart(10, "0") + " 00000 n ");
    s += id + " 0 obj\n<< " + body + " >>\nendobj\n";
  }
  const start = s.length;
  return Buffer.from(
    s +
      "xref\n0 4\n" +
      offsets.join("\n") +
      "\ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
}
test("preview, first download, matching hash, protected replacement and local drift", (t) => {
  const root = temp(t);
  const c = catalog(),
    e = c.files[0]!;
  const source = {
    method: "fetch" as const,
    page: page.url,
    url,
    obtained_at: new Date().toISOString(),
  };
  const target = join(root, destination(c.school, e));
  assert.match(record(root, c, e, pdf(1), source, true), /^new/);
  assert(!existsSync(target));
  assert.match(record(root, c, e, pdf(1), source), /^new/);
  assert.equal(e.current!.pages, 1);
  assert.equal(record(root, c, e, pdf(1), source), "unchanged");
  assert.match(record(root, c, e, pdf(2), source), /^changed/);
  assert.deepEqual(readFileSync(target), pdf(1));
  const old = e.current!.sha256,
    next = e.candidate!.sha256;
  assert.throws(() => accept(root, e, old));
  assert.throws(() => accept(root, e, next, () => "not saved"));
  accept(root, e, next, () => "oid sha256:" + old);
  assert.equal(e.previous_sha256, old);
  assert.equal(e.candidate, undefined);
  assert.deepEqual(readFileSync(target), pdf(2));
  writeFileSync(target, "local change");
  assert.throws(() => verify(root, e.current!), /Local change/);
});
test("rejects traversal, ambiguous targets, unlisted hosts and malformed records", () => {
  for (const id of ["../x", "1/2", "..", "C:foo", "a\\b", "%2e", "CON", "index", "abc."]) {
    const c = catalog();
    Object.assign(c.files[0]!, { kind: "department", id });
    assert.throws(() => validate(c, c.school));
  }
  assert.throws(() => inside(tmpdir(), "../outside"));
  const c = catalog();
  c.files[0]!.url = "https://unit.example.evil/file";
  assert.throws(() => validate(c, c.school));
  c.files[0]!.url = url;
  c.files.push({ ...c.files[0]! });
  assert.throws(() => validate(c, c.school), /Duplicate/);
});
test("answer material stays outside paper and question trees, all seasons have separate paths", () => {
  const e: Entry = { year: 2027, kind: "answer", id: "mc", verified: false };
  assert.equal(destination("nycu", e), "official-after-solving/2027/nycu/answer-mc.pdf");
  assert.equal(
    destination("nycu", { ...e, kind: "objection", season: "recommended" }),
    "official-after-solving/2027/nycu/recommended/objection-mc.pdf",
  );
  assert.equal(
    destination("nccu", { ...e, kind: "paper", season: "in_service" }),
    "paper-originals/2027/nccu/in_service/mc.pdf",
  );
});
test("static links are bounded by the page allowlist and NTU directory year", () => {
  const p = { url: "https://exam.aca.ntu.edu.tw/grab/Brochure/detail", verified: true };
  const html =
    '<a href="116/K07.pdf">◆ K07</a><a href="115/901.pdf">old</a><a href="//other.example/x.pdf">bad</a><a href="x?f=1&amp;y=2"><span>簡章</span></a>';
  const found = links({ bytes: Buffer.from(html), url: p.url }, p);
  assert.equal(found.size, 3);
  assert.deepEqual(
    [...found.keys()].map((u) => ntuCode(u, 2027)),
    ["K07", undefined, undefined],
  );
  assert.equal(found.get("https://exam.aca.ntu.edu.tw/grab/Brochure/x?f=1&y=2"), "簡章");
});
test("keeps the first label of a file linked twice", () => {
  const p = { url: "https://example.edu/", verified: true };
  const html = '<a href="/n.pdf">116 報名人數</a><a href="/n.pdf">報名人數一覽表</a>';
  assert.deepEqual(
    [...links({ bytes: Buffer.from(html), url: p.url }, p)],
    [["https://example.edu/n.pdf", "116 報名人數"]],
  );
});
test("manual redirects, per-host timing and Retry-After", async () => {
  let now = 0;
  const calls: number[] = [];
  const r = new Reader(
    async (_, init) => {
      assert.equal(init?.redirect, "manual");
      calls.push(now);
      if (calls.length === 1)
        return new Response(null, { status: 503, headers: { "Retry-After": "8" } });
      if (calls.length === 2)
        return new Response(null, { status: 302, headers: { Location: "/file2.pdf" } });
      return new Response(pdf(1));
    },
    async (ms) => {
      now += ms;
    },
    () => now,
  );
  await r.get(page, url);
  await r.get(page, url);
  assert.deepEqual(calls, [0, 8000, 13000, 18000]);
});
test("never follows foreign redirects or retries a blocked host", async () => {
  for (const response of [
    new Response(null, { status: 302, headers: { Location: "https://other.example/x" } }),
    new Response(null, { status: 429 }),
    new Response("<html><input type=password></html>"),
  ]) {
    let count = 0;
    const r = new Reader(async () => {
      count++;
      return response;
    });
    await assert.rejects(r.get(page, url));
    if (response.status !== 302) await assert.rejects(r.get(page, url));
    assert.equal(count, 1);
  }
});
test("CLI downloads only current-year NTU links from a stubbed index", (t) => {
  const root = temp(t);
  mkdirSync(join(root, "sources"));
  mkdirSync(join(root, "admissions"));
  writeFileSync(join(root, ".gitattributes"), "*.pdf filter=lfs diff=lfs merge=lfs -text\n");
  const file = join(root, "sources/ntu.yml");
  const index = "https://exam.aca.ntu.edu.tw/grab/Brochure/detail";
  save(file, { school: "ntu", pages: { departments: { url: index, verified: true } }, files: [] });
  const html =
    '<a href="116/K07.pdf">◆ K07 test</a><a href="115/701.pdf">701</a><a href="https://external.example/x.pdf">Bad</a>';
  const stub = `globalThis.fetch=async u=>{
   if(u.href===${JSON.stringify(index)})return new Response(${JSON.stringify(html)});
   if(u.href==="https://exam.aca.ntu.edu.tw/grab/Brochure/116/K07.pdf")return new Response(Buffer.from("${pdf(1).toString("base64")}","base64"));
   throw new Error("Unexpected URL");
 };`;
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--import",
      "data:text/javascript," + encodeURIComponent(stub),
      "src/sources/cli.ts",
      "fetch",
      root,
      "--school",
      "ntu",
      "--year",
      "2027",
      "--kind",
      "department",
      "--all-departments",
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  const c = readCatalog(file, "ntu");
  assert.equal(c.files.length, 1);
  const s = c.files[0]!.current!;
  assert.equal(s.path, "admissions/2027/ntu/departments/K07.pdf");
  assert.equal(s.page, index);
  verify(root, s);
});
test("CLI rejects missing arguments and imports a manual file with provenance", (t) => {
  const root = temp(t);
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", "src/sources/cli.ts", ...args], {
      encoding: "utf8",
    });
  assert.match(run("check").stderr, /Usage:/);
  mkdirSync(join(root, "sources"));
  mkdirSync(join(root, "admissions"));
  writeFileSync(join(root, ".gitattributes"), "*.pdf filter=lfs diff=lfs merge=lfs -text\n");
  const file = join(root, "sources/ntu.yml");
  save(file, catalog());
  const input = join(root, "manual.pdf");
  writeFileSync(input, pdf(1));
  const result = run(
    "import",
    root,
    "--school",
    "ntu",
    "--year",
    "2027",
    "--kind",
    "prospectus",
    "--file",
    input,
  );
  assert.equal(result.status, 0, result.stderr);
  const e = readCatalog(file, "ntu").files[0]!;
  assert.equal(e.current?.method, "import");
  assert.equal(e.current?.url, url);
  verify(root, e.current!);
  const check = run("check", root, "--school", "ntu", "--json");
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /local/);
  const c = readCatalog(file, "ntu");
  for (const due of ["2027-02-01", "2027-01-29"]) {
    c.files.push({ kind: "answer", year: 2027, verified: false, id: due, due });
  }
  save(file, c);
  for (const year of [2025, 2026]) {
    mkdirSync(join(root, "admissions", String(year), "ntu"), { recursive: true });
    writeFileSync(join(root, "admissions", String(year), "ntu", "departments.yml"), "");
  }
  mkdirSync(join(root, "admission-stats/2025/ntu"), { recursive: true });
  writeFileSync(join(root, "admission-stats/2025/ntu/registration.pdf"), pdf(1));
  const rows = JSON.parse(run("check", root, "--school", "ntu", "--json").stdout) as {
    status: string;
    item: string;
  }[];
  assert.deepEqual(
    rows.slice(0, 2).map((r) => r.item),
    ["2027-01-29", "2027-02-01"],
  );
  assert(rows.some((r) => r.status === "needs-yaml" && r.item.includes("2025")));
  assert(rows.some((r) => r.status === "missing-registration" && r.item.includes("2026")));
});
