import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parse, stringify } from "yaml";
import { DepartmentsYml } from "@prograds/shared";
import { draft } from "./nccu.js";
import { readCatalog } from "./sources/model.js";
import { digest } from "./sources/store.js";
import { resolveRoot } from "./validate/runner.js";

function main() {
  const {
    positionals: [content, y, out, ...extra],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: { previous: { type: "boolean" }, alias: { type: "string" } },
  });
  assert(
    content && y && /^\d{4}$/.test(y) && out && !extra.length,
    "Usage: draft-nccu <content-root> <year> <draft-root> [--previous] [--alias oldName=slug]",
  );
  const year = Number(y),
    root = resolveRoot(content),
    dest = resolveRoot(out);
  const file = path.join(dest, "admissions", y, "nccu", "departments.yml");
  const report = path.join(dest, "reports", "nccu-" + year + ".md");
  assert(
    !existsSync(file) && !existsSync(report),
    "Draft or report exists. Use a new output directory: " + dest,
  );
  const catalog = readCatalog(path.join(root, "sources", "nccu.yml"), "nccu");
  const evidence: string[] = [];
  function read(yr: number, kind: "prospectus" | "registration") {
    const s = catalog.files.find(
      (e) => e.year === yr && e.kind === kind && (e.season ?? "exam") === "exam",
    )?.current;
    if (!s) return;
    const bytes = readFileSync(path.join(root, s.path));
    assert(digest(bytes) === s.sha256, "Source SHA-256 mismatch: " + s.path);
    const pages = JSON.parse(
      execFileSync(process.execPath, ["--import", "tsx", "src/page-text.ts"], {
        cwd: fileURLToPath(new URL("../../pdf-extract/", import.meta.url)),
        input: bytes,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
        stdio: ["pipe", "pipe", "pipe"],
      }),
    ) as string[];
    assert(pages.length === s.pages, "Page count mismatch: " + s.path);
    evidence.push("- `" + s.path + "` (" + s.pages + " 頁) SHA-256 `" + s.sha256 + "`");
    return pages;
  }
  function prospectus(yr: number) {
    const pages = read(yr, "prospectus");
    assert(pages, "Missing prospectus record for " + yr);
    return pages;
  }
  const previous = values.previous
    ? {
        pages: prospectus(year - 1),
        yaml: DepartmentsYml.parse(
          parse(
            readFileSync(
              path.join(root, "admissions", String(year - 1), "nccu", "departments.yml"),
              "utf8",
            ),
          ),
        ),
      }
    : undefined;
  const result = draft(year, prospectus(year), read(year, "registration"), previous, values.alias);
  for (const f of [file, report]) mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(report, result.report + "\n## 來源\n\n" + evidence.join("\n") + "\n", {
    flag: "wx",
  });
  writeFileSync(file, stringify(result.yaml, { lineWidth: 0 }), { flag: "wx" });
  process.stdout.write(file + "\n" + report + "\nReview items: " + result.issues.length + "\n");
}
try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
