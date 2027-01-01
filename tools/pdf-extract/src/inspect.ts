import * as mupdf from "mupdf";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Keep the parser in a separate process. Only the page count crosses stdout.
export function countPages(bytes: Buffer): number {
  if (bytes.subarray(0, 5).toString() !== "%PDF-" || !bytes.subarray(-1024).includes("%%EOF"))
    throw new Error("Expected a complete PDF, not HTML or a Git LFS pointer");
  const doc = mupdf.Document.openDocument(bytes, "application/pdf");
  try {
    const pdf = doc.asPDF();
    if (!pdf || pdf.needsPassword()) throw new Error("Unreadable or encrypted PDF");
    const count = pdf.countPages();
    if (!count || pdf.wasRepaired()) throw new Error("Empty or damaged PDF");
    return count;
  } finally {
    doc.destroy();
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(String(countPages(readFileSync(0))));
  } catch {
    console.error("Invalid PDF");
    process.exitCode = 1;
  }
}
