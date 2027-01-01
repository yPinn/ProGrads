import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import {
  candidatePath,
  destination,
  validate,
  type Catalog,
  type Entry,
  type Snapshot,
} from "./model.js";
import { maxBytes } from "./http.js";

export function inside(root: string, rel: string) {
  let cursor = root;
  for (const part of rel.split("/")) {
    assert(
      part === ".gitattributes" || /^[a-z0-9][a-z0-9._-]*$/i.test(part),
      "Unsafe path: " + rel,
    );
    cursor = path.join(cursor, part);
    assert(
      !lstatSync(cursor, { throwIfNoEntry: false })?.isSymbolicLink(),
      "Unexpected symbolic link: " + rel,
    );
  }
  return cursor;
}

export function digest(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function inspect(bytes: Buffer) {
  assert(bytes.length <= maxBytes, "PDF exceeds size limit");
  let pages: number;
  try {
    pages = Number(
      execFileSync(process.execPath, ["--import", "tsx", "src/inspect.ts"], {
        cwd: fileURLToPath(new URL("../../../pdf-extract/", import.meta.url)),
        input: bytes,
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 30000,
        windowsHide: true,
      }),
    );
  } catch {
    throw new Error("Cannot open PDF. Check format, Git LFS and pdf-extract installation");
  }
  assert(Number.isSafeInteger(pages) && pages > 0, "Invalid PDF page count");
  return { sha256: digest(bytes), pages, size: bytes.length };
}

export function verify(root: string, s: Snapshot) {
  const file = inside(root, s.path);
  assert(existsSync(file), "Missing: " + s.path);
  const bytes = readFileSync(file);
  assert(
    bytes.length === s.size && digest(bytes) === s.sha256,
    "Local change or LFS pointer: " + s.path,
  );
}

export function record(
  root: string,
  c: Catalog,
  e: Entry,
  bytes: Buffer,
  source: Pick<Snapshot, "method" | "url" | "page" | "obtained_at">,
  preview = false,
) {
  const target = destination(c.school, e);
  const file = inside(root, target);
  if (e.current) verify(root, e.current);
  else assert(!existsSync(file), "Unrecorded file; import it first: " + target);
  if (e.candidate) verify(root, e.candidate);
  const meta = inspect(bytes);
  if (e.current?.sha256 === meta.sha256) {
    if (!preview && e.current.method === "local") {
      e.current = { path: target, ...meta, ...source };
      return "confirmed";
    }
    return "unchanged";
  }
  if (e.candidate?.sha256 === meta.sha256) return "candidate " + meta.sha256;
  assert(!e.candidate, "Pending candidate; review before another update");
  const rel = e.current ? candidatePath(target, meta.sha256) : target;
  const result = (e.current ? "changed " : "new ") + meta.sha256;
  if (!preview) {
    const output = inside(root, rel);
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, bytes, { flag: "wx" });
    e[e.current ? "candidate" : "current"] = { path: rel, ...meta, ...source };
  }
  return result;
}

function headPointer(root: string, file: string) {
  return execFileSync("git", ["show", "HEAD:" + file], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 2048,
  });
}
export function accept(root: string, e: Entry, sha: string, readPointer = headPointer) {
  const { current, candidate } = e;
  assert(
    current && candidate && candidate.sha256 === sha,
    "Specify the full pending candidate SHA-256",
  );
  verify(root, current);
  verify(root, candidate);
  // The old bytes must be recoverable even after the candidate replaces them.
  const pointer = readPointer(root, current.path);
  assert(
    pointer.split(/\r?\n/).includes("oid sha256:" + current.sha256),
    "Current PDF is not preserved in HEAD via LFS",
  );
  renameSync(inside(root, candidate.path), inside(root, current.path));
  e.previous_sha256 = current.sha256;
  e.current = { ...candidate, path: current.path };
  delete e.candidate;
}

export function save(file: string, c: Catalog) {
  validate(c, c.school);
  const temp = file + "." + randomUUID() + ".tmp";
  writeFileSync(temp, stringify(c, { lineWidth: 0, aliasDuplicateObjects: false }), { flag: "wx" });
  renameSync(temp, file);
}
