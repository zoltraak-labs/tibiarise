import assert from "node:assert/strict";
import test from "node:test";
import { createVerifyCharacterPost, MAX_OPEN_VERIFICATIONS } from "./handler";

const authenticatedSession = async () =>
  ({ user: { email: "user@example.test" } }) as never;
const allow = async () => ({ allowed: true, remaining: 1 });

function postRequest(body: unknown) {
  return new Request("http://test/api/verify-character", {
    method: "POST",
    body: JSON.stringify(body),
  }) as never;
}

function fakeDb(overrides: Record<string, unknown> = {}) {
  return {
    verifyCharacter: {
      findFirst: async () => null,
      count: async () => 0,
      create: async () => assert.fail("database called"),
      ...overrides,
    },
  } as never;
}

test("verification POST rejects unauthenticated requests", async () => {
  const post = createVerifyCharacterPost({
    db: fakeDb(),
    uuid: () => "code",
    now: () => 0,
    getSession: async () => null,
    limit: allow,
  });
  const response = await post(postRequest({ characterName: "Knight Name" }));
  assert.equal(response.status, 401);
});

test("verification POST validates its request body", async () => {
  const post = createVerifyCharacterPost({
    db: fakeDb(),
    uuid: () => "code",
    now: () => 0,
    getSession: authenticatedSession,
    limit: allow,
  });
  const response = await post(postRequest({ characterName: "   " }));
  assert.equal(response.status, 400);
});

test("verification POST is rate limited per user", async () => {
  let key = "";
  const post = createVerifyCharacterPost({
    db: fakeDb(),
    uuid: () => "code",
    now: () => 0,
    getSession: authenticatedSession,
    limit: async (value) => {
      key = value;
      return { allowed: false, remaining: 0 };
    },
  });
  const response = await post(postRequest({ characterName: "Knight Name" }));
  assert.equal(response.status, 429);
  assert.equal(key, "verify-post:user@example.test");
});

test("verification POST returns the open code for the same character", async () => {
  let where: any;
  const post = createVerifyCharacterPost({
    db: fakeDb({
      findFirst: async (input: any) => {
        where = input.where;
        return { verificationCode: "open-code" };
      },
    }),
    uuid: () => "new-code",
    now: () => 1_000,
    getSession: authenticatedSession,
    limit: allow,
  });
  const response = await post(postRequest({ characterName: " Knight Name " }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { code: "open-code" });
  assert.equal(where.userId, "user@example.test");
  assert.equal(where.characterName.equals, "Knight Name");
  assert.equal(where.expiresAt.gt.toISOString(), "1970-01-01T00:00:01.000Z");
});

test("verification POST caps open codes per user", async () => {
  const post = createVerifyCharacterPost({
    db: fakeDb({ count: async () => MAX_OPEN_VERIFICATIONS }),
    uuid: () => "code",
    now: () => 0,
    getSession: authenticatedSession,
    limit: allow,
  });
  const response = await post(postRequest({ characterName: "Knight Name" }));
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { error: "tooManyCodes" });
});

test("verification POST persists a seven-day expiration, derives userId from the session, and returns only its code", async () => {
  let data: any;
  const post = createVerifyCharacterPost({
    db: fakeDb({
      create: async (input: any) => {
        data = input.data;
        return input.data;
      },
    }),
    uuid: () => "fixed-code",
    now: () => 1_000,
    getSession: authenticatedSession,
    limit: allow,
  });
  const response = await post(postRequest({ characterName: " Knight Name " }));
  assert.equal(response.status, 201);
  assert.equal(data.userId, "user@example.test");
  assert.equal(data.characterName, "Knight Name");
  assert.equal(data.expiresAt.toISOString(), "1970-01-08T00:00:01.000Z");
  assert.deepEqual(await response.json(), { code: "fixed-code" });
});
