import path from "node:path";
import { VALIDATORS } from "./validate/registry.js";
import { runValidator } from "./validate/runner.js";

// Single entry for the offline content validators. `all` takes the content repo root and runs
// every type against its own folder; the process stops at the first type with errors.
// Usage: tsx src/validate.ts <faculty|admissions|admission-stats|questions> <dir>
//        tsx src/validate.ts all <content-repo>

const [type, dir] = process.argv.slice(2);
const types = Object.keys(VALIDATORS).join(" | ");

const validator = type ? VALIDATORS[type] : undefined;
if (!validator && type !== "all") {
  console.error(
    `Usage: tsx src/validate.ts <${types}> <dir>\n       tsx src/validate.ts all <content-repo>`,
  );
  process.exit(2);
}
if (!dir) {
  console.error(`Usage: tsx src/validate.ts ${type} <dir>`);
  process.exit(2);
}

if (validator) {
  runValidator(validator, dir);
} else {
  for (const [name, each] of Object.entries(VALIDATORS)) runValidator(each, path.join(dir, name));
}
