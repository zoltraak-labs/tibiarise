import assert from "node:assert/strict";
import test from "node:test";
import { createVerifyCharacterPost } from "./handler";

test("verification POST validates its request body", async () => {
  const post = createVerifyCharacterPost({
    db: {
      verifyCharacter: { create: async () => assert.fail("database called") },
    } as never,
    uuid: () => "code",
    now: () => 0,
  });
  const response = await post(
    new Request("http://test/api/verify-character", {
      method: "POST",
      body: JSON.stringify({ characterName: "" }),
    }) as never,
  );
  assert.equal(response.status, 400);
});

test("verification POST persists a seven-day expiration and returns only its code", async () => {
  let data: any;
  const post = createVerifyCharacterPost({
    db: {
      verifyCharacter: {
        create: async (input: any) => {
          data = input.data;
          return input.data;
        },
      },
    } as never,
    uuid: () => "fixed-code",
    now: () => 1_000,
  });
  const response = await post(
    new Request("http://test/api/verify-character", {
      method: "POST",
      body: JSON.stringify({
        characterName: "Knight Name",
        userId: "user@example.test",
      }),
    }) as never,
  );
  assert.equal(response.status, 201);
  assert.equal(data.expiresAt.toISOString(), "1970-01-08T00:00:01.000Z");
  assert.deepEqual(await response.json(), { code: "fixed-code" });
});
