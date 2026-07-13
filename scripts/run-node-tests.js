const { readdirSync } = require("node:fs");
const { join, relative } = require("node:path");
const { spawnSync } = require("node:child_process");

const suffix = process.argv[2] ?? ".test.ts";
const sourceDirectory = join(process.cwd(), "src");

function findTests(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return findTests(path);
    }

    return entry.isFile() && entry.name.endsWith(suffix) ? [path] : [];
  });
}

const tests = findTests(sourceDirectory)
  .map((path) => relative(process.cwd(), path))
  .sort();

if (tests.length === 0) {
  console.error(`No test files ending in ${suffix} were found under src/`);
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", ...tests],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
