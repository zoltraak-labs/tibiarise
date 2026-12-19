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

    if (!entry.isFile() || !entry.name.endsWith(suffix)) {
      return [];
    }
    // `.test.ts` also matches `foo.integration.test.ts`. Keep those for the
    // integration command, which uses the more specific suffix.
    if (suffix === ".test.ts" && entry.name.endsWith(".integration.test.ts")) {
      return [];
    }
    return [path];
  });
}

const tests = findTests(sourceDirectory)
  .map((path) => relative(process.cwd(), path))
  .sort();

if (tests.length === 0) {
  console.error(`No test files ending in ${suffix} were found under src/`);
  process.exit(1);
}

// Node 22+ reads `--test` arguments as glob patterns, so a route folder like
// `[inviteCode]` would match nothing and its tests would silently not run.
// Wrap each glob metacharacter in a character class to match it literally.
const literal = (path) => path.replace(/[[\]*?{}]/g, (char) => `[${char}]`);

const result = spawnSync(
  process.execPath,
  [
    "--import",
    "tsx",
    "--test",
    // Integration files share one Postgres. Isolation "none" runs them in one
    // process, one file at a time, so a job that counts the whole database
    // (or drops an index) does not see rows from another file.
    ...(suffix.includes(".integration.") ? ["--test-isolation=none"] : []),
    ...tests.map(literal),
  ],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
