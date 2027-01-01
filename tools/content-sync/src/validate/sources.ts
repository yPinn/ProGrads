import { readCatalog } from "../sources/model.js";
import type { ContentValidator } from "./runner.js";

// CI has only LFS pointers. The local check-sources command verifies the bytes.
export const sourcesValidator: ContentValidator = {
  label: "validate sources",
  match: (rel) => /\.ya?ml$/i.test(rel),
  checkFile(rel, full) {
    try {
      readCatalog(full, rel.replace(/\.yml$/, ""));
      return { ok: true, errors: [] };
    } catch (err) {
      return {
        ok: false,
        errors: [rel + ": " + (err instanceof Error ? err.message : String(err))],
      };
    }
  },
};
