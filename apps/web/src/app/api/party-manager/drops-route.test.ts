import assert from "node:assert/strict";
import test from "node:test";
import { createPartyDropsPost } from "./[id]/drops/handler";

const request = (body: unknown) => ({ json: async () => body });

test("party member can create a GOLD drop and BigInt is serialized", async () => {
  let createInput: any;
  const post = createPartyDropsPost({
    db: {
      partyDrop: {
        create: async (input: any) => {
          createInput = input;
          return {
            id: "drop-1",
            ...input.data,
            value: BigInt(input.data.value),
          };
        },
      },
    } as never,
    access: async () => ({ allowed: true, userId: "user-1" }),
  });

  const droppedAt = "2026-07-13T12:00:00.000Z";
  const response = await post(
    request({
      itemName: "Ferumbras' Hat",
      quantity: 1,
      value: "9223372036854775807",
      sold: false,
      source: "Ferumbras",
      currency: "GOLD",
      droppedAt,
      characterName: "Knight One",
    }),
    "party-1",
  );

  assert.equal(response.status, 201);
  assert.equal(createInput.data.partyId, "party-1");
  assert.equal(createInput.data.value, BigInt("9223372036854775807"));
  assert.equal(createInput.data.currency, "GOLD");
  assert.equal(createInput.data.characterName, "Knight One");
  assert.equal(createInput.data.droppedAt.toISOString(), droppedAt);
  assert.equal((await response.json()).value, "9223372036854775807");
});

test("party member can create a zero-value TIBIA_COIN drop without optional fields", async () => {
  let createInput: any;
  const post = createPartyDropsPost({
    db: {
      partyDrop: {
        create: async (input: any) => {
          createInput = input;
          return { id: "drop-2", ...input.data };
        },
      },
    } as never,
    access: async () => ({ allowed: true, userId: "user-1" }),
  });

  const response = await post(
    request({
      itemName: "Bag You Desire",
      quantity: 2,
      value: "0",
      currency: "TIBIA_COIN",
    }),
    "party-1",
  );

  assert.equal(response.status, 201);
  assert.equal(createInput.data.value, BigInt(0));
  assert.equal(createInput.data.currency, "TIBIA_COIN");
  assert.equal(createInput.data.source, undefined);
  assert.equal(createInput.data.characterName, undefined);
});

test("party drop creation returns 401 without a session", async () => {
  const post = createPartyDropsPost({
    db: {
      partyDrop: { create: async () => assert.fail("database called") },
    } as never,
    access: async () => ({
      allowed: false,
      status: 401,
      error: "Unauthorized",
    }),
  });

  const response = await post(request({}), "party-1");
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    error: { code: "UNAUTHORIZED" },
  });
});

test("party drop creation returns 403 for a non-member", async () => {
  const post = createPartyDropsPost({
    db: {
      partyDrop: { create: async () => assert.fail("database called") },
    } as never,
    access: async () => ({ allowed: false, status: 403, error: "Forbidden" }),
  });

  const response = await post(
    request({ itemName: "Item", quantity: 1, value: "1" }),
    "party-1",
  );
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: { code: "FORBIDDEN" } });
});

test("party drop creation returns 400 for an invalid payload", async () => {
  const post = createPartyDropsPost({
    db: {
      partyDrop: { create: async () => assert.fail("database called") },
    } as never,
    access: async () => ({ allowed: true, userId: "user-1" }),
  });

  const response = await post(
    request({ itemName: "", quantity: 0, value: "not-a-number" }),
    "party-1",
  );
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.ok(body.error.fields.itemName);
  assert.ok(body.error.fields.quantity);
  assert.ok(body.error.fields.value);
});

test("party drop creation returns a structured 500 and logs the cause", async () => {
  const errors: unknown[] = [];
  const post = createPartyDropsPost({
    db: {
      partyDrop: {
        create: async () => {
          throw new Error("database unavailable");
        },
      },
    } as never,
    access: async () => ({ allowed: true, userId: "user-1" }),
    logError: (_message, error) => errors.push(error),
  });

  const response = await post(
    request({ itemName: "Item", quantity: 1, value: "100" }),
    "party-1",
  );
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: { code: "INTERNAL_ERROR" },
  });
  assert.equal(errors.length, 1);
});
