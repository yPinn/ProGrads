// Compares each local .env with the .env.example beside it. Prints key names, never values.
// In an example, an uncommented key is required and a commented one is optional.
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

function read(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export function checkEnv(root) {
  const problems = [];
  const seen = new Map(); // key -> the first file that sets it, and its value
  const packages = ["apps", "packages", "tools"].flatMap((group) =>
    readdirSync(path.join(root, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${group}/${entry.name}/`),
  );

  for (const dir of ["", ...packages]) {
    const file = `${dir}.env`;
    const example = read(path.join(root, `${file}.example`));
    const local = read(path.join(root, file));

    if (example === null) {
      if (local !== null) problems.push(`${file}: has no .env.example, so it is likely left over`);
      continue;
    }
    const required = Object.keys(parseEnv(example));
    if (local === null) {
      if (required.length > 0) problems.push(`${file}: missing, copy ${file}.example`);
      continue;
    }

    const optional = [...example.matchAll(/^#[ \t]*([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]);
    const env = parseEnv(local);
    for (const key of required) {
      if (!env[key]) problems.push(`${file}: ${key} is required but not set`);
    }
    for (const [key, raw] of Object.entries(env)) {
      if (!required.includes(key) && !optional.includes(key)) {
        problems.push(`${file}: ${key} is no longer in .env.example`);
      }
      if (!raw) continue;

      let value = raw;
      if (key === "CONTENT_DIR") {
        try {
          value = realpathSync.native(path.resolve(root, dir, raw)); // ignore slash and case style
        } catch {
          problems.push(`${file}: CONTENT_DIR points to a folder that does not exist`);
          continue;
        }
      }
      const first = seen.get(key);
      if (!first) seen.set(key, { file, value });
      else if (first.value !== value) problems.push(`${file}: ${key} differs from ${first.file}`);
    }
  }
  return problems;
}

if (process.argv[1] === import.meta.filename) {
  const root = path.resolve(import.meta.dirname, "..");
  const problems = checkEnv(root);
  const wanted = readFileSync(path.join(root, ".nvmrc"), "utf8").trim();
  const running = process.versions.node;
  if (running.split(".")[0] !== wanted) {
    problems.push(`Node ${running} is running, .nvmrc asks for ${wanted}`);
  }

  if (problems.length > 0) {
    console.error(`env:check: ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exitCode = 1;
  } else console.log("env:check: ok");
}
