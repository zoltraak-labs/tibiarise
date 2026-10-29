// Uploads the Windows installer built by `tauri build` to Vercel Blob, so the
// site can link to it while the GitHub repository stays private.
//
// Two copies:
// - companion/TibiaRise-Companion-x64-setup.exe: the stable link the site's
//   download button points to, overwritten on every release, with a short
//   cache so a new version shows up within minutes.
// - companion/v<version>/TibiaRise-Companion-<version>-x64-setup.exe: one
//   copy per version that never changes.
//
// Needs BLOB_READ_WRITE_TOKEN (the site's Blob store). Run from the repo root
// after the build: node apps/companion/scripts/upload-installer.mjs

import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { put } from "@vercel/blob";

const STABLE_PATH = "companion/TibiaRise-Companion-x64-setup.exe";
const STABLE_CACHE_SECONDS = 5 * 60;

const app = join(dirname(fileURLToPath(import.meta.url)), "..");

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error(
    "BLOB_READ_WRITE_TOKEN is not set. Add the site's Blob store token as a repository secret.",
  );
  process.exit(1);
}

const { version } = JSON.parse(
  readFileSync(join(app, "src-tauri", "tauri.conf.json"), "utf8"),
);

const bundleDir = join(app, "target", "release", "bundle", "nsis");
let installers = [];
try {
  installers = readdirSync(bundleDir).filter((name) =>
    name.endsWith("-setup.exe"),
  );
} catch {
  // Reported below: the build did not produce an installer.
}
if (installers.length !== 1) {
  console.error(
    `Expected one *-setup.exe in ${bundleDir}, found: ${installers.join(", ") || "none"}`,
  );
  process.exit(1);
}
const installer = readFileSync(join(bundleDir, installers[0]));

const upload = (pathname, cacheControlMaxAge) =>
  put(pathname, installer, {
    access: "public",
    addRandomSuffix: false,
    // A re-run of the same version replaces its files.
    allowOverwrite: true,
    contentType: "application/vnd.microsoft.portable-executable",
    multipart: true,
    ...(cacheControlMaxAge ? { cacheControlMaxAge } : {}),
  });

const versioned = await upload(
  `companion/v${version}/TibiaRise-Companion-${version}-x64-setup.exe`,
);
const stable = await upload(STABLE_PATH, STABLE_CACHE_SECONDS);

console.log(`Uploaded ${installers[0]} (${installer.length} bytes)`);
console.log(`Stable:    ${stable.url}`);
console.log(`Versioned: ${versioned.url}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      `### TibiaRise Companion v${version}`,
      "",
      `- Stable download (set NEXT_PUBLIC_COMPANION_DOWNLOAD_URL to this): ${stable.url}`,
      `- This version: ${versioned.url}`,
      "",
    ].join("\n"),
  );
}
