// Publishes the Windows installer built by `tauri build` on
// downloads.tibiarise.app (a Cloudflare R2 bucket), so the site can link to
// it while the GitHub repository stays private.
//
// Three files:
// - companion/TibiaRise-Companion-x64-setup.exe: the stable link the site's
//   download button points to, overwritten on every release, with a short
//   cache so a new version shows up within minutes.
// - companion/v<version>/TibiaRise-Companion-<version>-x64-setup.exe: one
//   copy per version that never changes.
// - companion/latest.json: the manifest the installed app's updater reads.
//   Uploaded last, so it never points at an installer that is not there yet.
//   The signature comes from the .sig that `tauri build` writes next to the
//   installer when TAURI_SIGNING_PRIVATE_KEY is set.
//
// Apps up to 0.2.1 only know the old manifest on Vercel Blob. While
// BLOB_READ_WRITE_TOKEN is set, the same manifest goes there too, pointing at
// the installer on R2. Remove the secret once nobody runs those versions.
//
// Needs the R2_* settings named in r2-upload.mjs. Optional RELEASE_NOTES goes
// into the manifest. Run from the repo root after the build:
// node apps/companion/scripts/upload-installer.mjs

import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { put } from "@vercel/blob";
import { createR2Upload, readR2Config } from "./r2-upload.mjs";
import { buildManifest } from "./update-manifest.mjs";

const PUBLIC_URL = "https://downloads.tibiarise.app";
const STABLE_PATH = "companion/TibiaRise-Companion-x64-setup.exe";
const STABLE_CACHE_SECONDS = 5 * 60;
// A re-run of the same version replaces its file, so not forever.
const VERSIONED_CACHE_SECONDS = 60 * 60;
const MANIFEST_PATH = "companion/latest.json";
const MANIFEST_CACHE_SECONDS = 60;

const app = join(dirname(fileURLToPath(import.meta.url)), "..");

let upload;
try {
  upload = createR2Upload(readR2Config(process.env));
} catch (error) {
  console.error(error.message);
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

let signature = "";
try {
  signature = readFileSync(join(bundleDir, `${installers[0]}.sig`), "utf8");
} catch {
  console.error(
    `No ${installers[0]}.sig next to the installer. Set TAURI_SIGNING_PRIVATE_KEY for the build.`,
  );
  process.exit(1);
}

const versionedPath = `companion/v${version}/TibiaRise-Companion-${version}-x64-setup.exe`;
const uploadInstaller = (path, seconds) =>
  upload(path, installer, {
    contentType: "application/vnd.microsoft.portable-executable",
    cacheControl: `public, max-age=${seconds}`,
  });

await uploadInstaller(versionedPath, VERSIONED_CACHE_SECONDS);
await uploadInstaller(STABLE_PATH, STABLE_CACHE_SECONDS);

const manifest = buildManifest({
  version,
  notes: process.env.RELEASE_NOTES,
  publishedAt: new Date(),
  signature,
  url: `${PUBLIC_URL}/${versionedPath}`,
});
const manifestText = JSON.stringify(manifest, null, 2);
await upload(MANIFEST_PATH, manifestText, {
  contentType: "application/json",
  cacheControl: `public, max-age=${MANIFEST_CACHE_SECONDS}`,
});

const links = [
  ["Stable download", `${PUBLIC_URL}/${STABLE_PATH}`],
  ["This version", `${PUBLIC_URL}/${versionedPath}`],
  ["Updater manifest", `${PUBLIC_URL}/${MANIFEST_PATH}`],
];
if (process.env.BLOB_READ_WRITE_TOKEN) {
  const old = await put(MANIFEST_PATH, manifestText, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: MANIFEST_CACHE_SECONDS,
  });
  links.push(["Manifest for apps up to 0.2.1", old.url]);
} else {
  console.warn(
    "BLOB_READ_WRITE_TOKEN is not set: apps up to 0.2.1 will not see this version.",
  );
}

console.log(`Uploaded ${installers[0]} (${installer.length} bytes)`);
for (const [label, url] of links) console.log(`${label}: ${url}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      `### tibiarise Companion v${version}`,
      "",
      ...links.map(([label, url]) => `- ${label}: ${url}`),
      "",
    ].join("\n"),
  );
}
