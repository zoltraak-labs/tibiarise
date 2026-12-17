// Puts release files in the Cloudflare R2 bucket behind
// downloads.tibiarise.app. Kept apart from upload-installer.mjs so the
// requests can be tested without a network.

import { AwsClient } from "aws4fetch";

const NAMES = [
  "R2_ACCOUNT_ID",
  "R2_DOWNLOADS_ACCESS_KEY_ID",
  "R2_DOWNLOADS_SECRET_ACCESS_KEY",
  "R2_DOWNLOADS_BUCKET",
];

/** Reads the settings, naming everything that is missing at once. */
export function readR2Config(env) {
  const missing = NAMES.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing for the R2 upload: ${missing.join(", ")}`);
  }
  return {
    accountId: env.R2_ACCOUNT_ID.trim(),
    accessKeyId: env.R2_DOWNLOADS_ACCESS_KEY_ID.trim(),
    secretAccessKey: env.R2_DOWNLOADS_SECRET_ACCESS_KEY.trim(),
    bucket: env.R2_DOWNLOADS_BUCKET.trim(),
  };
}

/** A function that uploads one file and throws when R2 refuses it. */
export function createR2Upload(config, fetchImpl = fetch) {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  return async function upload(path, body, { contentType, cacheControl }) {
    const request = await client.sign(
      `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}/${path}`,
      {
        method: "PUT",
        body,
        headers: { "content-type": contentType, "cache-control": cacheControl },
      },
    );
    const response = await fetchImpl(request);
    if (!response.ok) {
      throw new Error(`R2 refused ${path}: ${response.status}`);
    }
  };
}
