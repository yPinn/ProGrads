import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkEnv } from "./check-env.mjs";

function check(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), "check-env-"));
  t.after(() => rmSync(root, { recursive: true }));
  for (const dir of ["apps/api", "packages/db", "tools/sync", "content"]) {
    mkdirSync(path.join(root, dir), { recursive: true });
  }
  for (const [file, text] of Object.entries(files)) writeFileSync(path.join(root, file), text);
  return checkEnv(root);
}

const example = "URL=x\n# CONTENT_DIR=/path/to/content\n";

test("accepts matching files, and a missing file when every key is optional", (t) => {
  const problems = check(t, {
    "apps/api/.env.example": example,
    "apps/api/.env": "URL=secret\nCONTENT_DIR=../../content\n",
    "packages/db/.env.example": example,
    "packages/db/.env": 'URL="secret"\nCONTENT_DIR=../../content/\n',
    "tools/sync/.env.example": "# PORT=1\n",
  });
  assert.deepEqual(problems, []);
});

test("reports each kind of drift without printing values", (t) => {
  const problems = check(t, {
    ".env": "OLD=secret\n",
    "apps/api/.env.example": example,
    "apps/api/.env": "URL=secret-a\nJWT=secret\nCONTENT_DIR=./gone-secret\n",
    "packages/db/.env.example": example,
    "packages/db/.env": "URL=secret-b\n",
    "tools/sync/.env.example": example,
    "tools/sync/.env": "URL=\n",
  });
  assert.deepEqual(problems.sort(), [
    ".env: has no .env.example, so it is likely left over",
    "apps/api/.env: CONTENT_DIR points to a folder that does not exist",
    "apps/api/.env: JWT is no longer in .env.example",
    "packages/db/.env: URL differs from apps/api/.env",
    "tools/sync/.env: URL is required but not set",
  ]);
});

test("reports a missing file that has required keys", (t) => {
  assert.deepEqual(check(t, { "apps/api/.env.example": example }), [
    "apps/api/.env: missing, copy apps/api/.env.example",
  ]);
});
