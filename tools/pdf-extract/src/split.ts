import * as mupdf from "mupdf";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Splits one PDF into several PDFs by page range — for source files that bundle multiple
// exam subjects back-to-back (e.g. NCCU's per-department master PDFs). Each range keeps
// its own copy of the full page objects (rearrangePages on a fresh PDFDocument per output),
// so outputs are independent, standalone PDFs.
//
// Usage: split <pdf> <out-dir> <name1>:<start1>-<end1> [<name2>:<start2>-<end2> ...]
//   start/end are 1-based, inclusive page numbers.

const [, , pdfArg, outDirArg, ...rangeArgs] = process.argv;

if (!pdfArg || !outDirArg || rangeArgs.length === 0) {
  console.error(
    "Usage: split <pdf> <out-dir> <name1>:<start1>-<end1> [<name2>:<start2>-<end2> ...]",
  );
  process.exit(2);
}

const pdfPath = path.resolve(pdfArg);
if (!existsSync(pdfPath)) {
  console.error(`File not found: ${pdfPath}`);
  process.exit(2);
}

const outDir = path.resolve(outDirArg);

const ranges = rangeArgs.map((arg) => {
  const match = /^([a-z0-9-]+):(\d+)-(\d+)$/.exec(arg);
  if (!match) {
    console.error(`Invalid range "${arg}", expected <name>:<start>-<end>`);
    process.exit(2);
  }
  const [, name, startStr, endStr] = match;
  const start = Number(startStr);
  const end = Number(endStr);
  if (start < 1 || end < start) {
    console.error(`Invalid page range in "${arg}": start must be >=1 and <= end`);
    process.exit(2);
  }
  return { name, start, end };
});

mkdirSync(outDir, { recursive: true });
const sourceBytes = readFileSync(pdfPath);
let written = 0;

for (const { name, start, end } of ranges) {
  const doc = new mupdf.PDFDocument(sourceBytes);
  const total = doc.countPages();
  if (end > total) {
    console.error(`  ${name}: skipped, pages ${start}-${end} exceed the page count (${total})`);
    doc.destroy();
    continue;
  }
  const keep: number[] = [];
  for (let i = start - 1; i <= end - 1; i++) keep.push(i);
  doc.rearrangePages(keep);

  const outPath = path.join(outDir, `${name}.pdf`);
  // mupdf 1.28.1 tightened PDFDocument.save()'s type to require the options arg
  // (still optional at runtime — ensureOptions() treats undefined same as omitted).
  doc.save(outPath, undefined);
  // eslint-disable-next-line no-console
  console.log(`  ${name}.pdf: pages ${start}-${end}`);
  doc.destroy();
  written++;
}

// eslint-disable-next-line no-console
console.log(`split: ${written} of ${ranges.length} file(s) written to ${outDir}`);
if (written < ranges.length) process.exitCode = 1;
