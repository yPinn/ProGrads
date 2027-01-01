// Deletes build output and caches, nothing else. For node_modules, use pnpm's own `pnpm purge`.
// The list is explicit because `git clean -X` would also take .env, tasks/ and .claude/.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const generated = [
  ".nuxt",
  ".output",
  ".turbo",
  "coverage",
  "dist",
  "generated",
  "node_modules/.cache",
];

const packages = ["apps", "packages", "tools"].flatMap((group) =>
  readdirSync(path.join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${group}/${entry.name}`),
);

for (const dir of [".", ...packages]) {
  for (const name of generated) {
    const target = path.join(root, dir, name);
    if (!existsSync(target)) continue;
    rmSync(target, { recursive: true, force: true });
    console.log(`Removed ${path.relative(root, target)}`);
  }
}
