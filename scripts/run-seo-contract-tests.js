const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const webDirectory = join(__dirname, "..", "apps", "web");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: webDirectory,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: "inherit",
  });

  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npm", ["run", "build"]);
run(process.execPath, [join(__dirname, "assert-next-rendering.js")]);
run(process.execPath, [
  "--import",
  "tsx",
  "--test",
  "src/seo/production-http-contract.test.tsx",
]);
