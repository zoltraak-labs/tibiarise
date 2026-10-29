import assert from "node:assert/strict";
import test from "node:test";
import { buildManifest } from "./update-manifest.mjs";

const input = {
  version: "0.2.0",
  notes: "Fixes the OCR on bestiary screenshots",
  publishedAt: new Date("2026-11-01T12:00:00Z"),
  signature: "dW50cnVzdGVk\n",
  url: "https://blob.example/companion/v0.2.0/setup.exe",
};

test("the manifest lists the versioned installer and its trimmed signature", () => {
  assert.deepEqual(buildManifest(input), {
    version: "0.2.0",
    notes: "Fixes the OCR on bestiary screenshots",
    pub_date: "2026-11-01T12:00:00.000Z",
    platforms: {
      "windows-x86_64": {
        signature: "dW50cnVzdGVk",
        url: "https://blob.example/companion/v0.2.0/setup.exe",
      },
    },
  });
});

test("notes default to an empty string", () => {
  assert.equal(buildManifest({ ...input, notes: undefined }).notes, "");
});

test("a missing or blank signature is an error, never an unsigned update", () => {
  assert.throws(() => buildManifest({ ...input, signature: "" }), /signature/);
  assert.throws(
    () => buildManifest({ ...input, signature: "  \n" }),
    /signature/,
  );
  assert.throws(
    () => buildManifest({ ...input, signature: undefined }),
    /signature/,
  );
});
