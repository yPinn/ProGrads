import * as mupdf from "mupdf";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Keep empty pages so array indices still refer to physical PDF pages.
export function pageText(bytes: Buffer): string[] {
  const doc = mupdf.Document.openDocument(bytes, "application/pdf");
  try {
    if (doc.needsPassword() || !doc.asPDF() || !doc.countPages()) throw new Error("Unreadable PDF");
    return Array.from({ length: doc.countPages() }, (_, i) => {
      const page = doc.loadPage(i);
      try {
        const text = page.toStructuredText("");
        try {
          return text.asText();
        } finally {
          text.destroy();
        }
      } finally {
        page.destroy();
      }
    });
  } finally {
    doc.destroy();
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(pageText(readFileSync(0))));
}
