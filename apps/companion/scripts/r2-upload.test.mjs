import assert from "node:assert/strict";
import test from "node:test";
import { createR2Upload, readR2Config } from "./r2-upload.mjs";

const env = {
  R2_ACCOUNT_ID: "acct",
  R2_DOWNLOADS_ACCESS_KEY_ID: "key",
  R2_DOWNLOADS_SECRET_ACCESS_KEY: "secret",
  R2_DOWNLOADS_BUCKET: "downloads",
};
const file = { contentType: "application/json", cacheControl: "max-age=60" };

test("every missing setting is named", () => {
  assert.throws(
    () => readR2Config({ ...env, R2_DOWNLOADS_BUCKET: " ", R2_ACCOUNT_ID: "" }),
    /R2_ACCOUNT_ID, R2_DOWNLOADS_BUCKET/,
  );
});

test("a file is PUT signed, with its type and cache time", async () => {
  let sent;
  const upload = createR2Upload(readR2Config(env), async (request) => {
    sent = request;
    return new Response(null, { status: 200 });
  });
  await upload("companion/latest.json", "{}", file);
  assert.equal(sent.method, "PUT");
  assert.equal(
    sent.url,
    "https://acct.r2.cloudflarestorage.com/downloads/companion/latest.json",
  );
  assert.equal(sent.headers.get("content-type"), "application/json");
  assert.equal(sent.headers.get("cache-control"), "max-age=60");
  assert.match(sent.headers.get("authorization"), /^AWS4-HMAC-SHA256 /);
  assert.equal(await sent.text(), "{}");
});

test("a refused upload stops the release", async () => {
  const upload = createR2Upload(
    readR2Config(env),
    async () => new Response(null, { status: 403 }),
  );
  await assert.rejects(upload("companion/latest.json", "{}", file), /403/);
});
