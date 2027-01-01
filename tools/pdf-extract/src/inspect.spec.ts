import assert from "node:assert/strict";
import { test } from "node:test";
import * as mupdf from "mupdf";
import { pageText } from "./page-text.js";
import { countPages } from "./inspect.js";

test("counts actual PDF pages and rejects placeholders and truncated files", () => {
  const doc = new mupdf.PDFDocument();
  for (let i = 0; i < 2; i++) doc.insertPage(-1, doc.addPage([0, 0, 100, 100], 0, {}, ""));
  const bytes = Buffer.from(doc.saveToBuffer("").asUint8Array());
  assert.equal(countPages(bytes), 2);
  assert.deepEqual(
    pageText(bytes).map((t) => t.trim()),
    ["", ""],
  );
  doc.destroy();
  for (const value of [
    bytes.subarray(0, 50),
    Buffer.from("version https://git-lfs.github.com/spec/v1"),
    Buffer.from("<html>Error</html>"),
    Buffer.from("%PDF-1.4\n%%EOF"),
  ])
    assert.throws(() => countPages(value));
});
