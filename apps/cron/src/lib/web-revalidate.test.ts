import assert from "node:assert/strict";
import test from "node:test";
import {
  REVALIDATE_BATCH_SIZE,
  revalidateBatches,
  revalidateWebCharacters,
} from "./web-revalidate";

test("batches drop blanks and duplicates", () => {
  const names = Array.from(
    { length: REVALIDATE_BATCH_SIZE + 1 },
    (_, i) => `Name ${i}`,
  );
  const batches = revalidateBatches([...names, " ", "Name 0"]);
  assert.equal(batches.length, 2);
  assert.equal(batches[0].length, REVALIDATE_BATCH_SIZE);
  assert.deepEqual(batches[1], [`Name ${REVALIDATE_BATCH_SIZE}`]);
});

test("does nothing without a URL and secret", async () => {
  let calls = 0;
  await revalidateWebCharacters(["Bubble"], {}, (async () => {
    calls++;
    return new Response(null);
  }) as typeof fetch);
  assert.equal(calls, 0);
});

test("posts names with the bearer secret and survives failures", async () => {
  const requests: { auth: string | null; body: unknown }[] = [];
  await revalidateWebCharacters(
    ["Bubble", "Eternal Oblivion"],
    { WEB_REVALIDATE_URL: "http://web/api", REVALIDATE_SECRET: "s3cret" },
    (async (_url: string, init: RequestInit) => {
      requests.push({
        auth: new Headers(init.headers).get("authorization"),
        body: JSON.parse(String(init.body)),
      });
      throw new Error("down");
    }) as unknown as typeof fetch,
  );
  assert.deepEqual(requests, [
    {
      auth: "Bearer s3cret",
      body: { names: ["Bubble", "Eternal Oblivion"] },
    },
  ]);
});
