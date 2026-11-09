import assert from "node:assert/strict";
import test from "node:test";
import { createPartyPresenceGet } from "./handler";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const request = () =>
  new Request("http://test/api/companion/parties/p1/presence");
const context = { params: Promise.resolve({ id: "p1" }) };

function setup(members: unknown[], devices: unknown[] = []) {
  const queries: Record<string, unknown> = {};
  const get = createPartyPresenceGet({
    db: {
      partyMember: {
        findMany: async (args: unknown) => {
          queries.members = args;
          return members;
        },
      },
      companionDevice: {
        findMany: async (args: unknown) => {
          queries.devices = args;
          return devices;
        },
      },
    } as never,
    now: () => NOW,
    authenticate: async () => ({ id: "d1", userId: "u1" }),
    limit: () => ({ allowed: true, remaining: 1 }),
  });
  return { get, queries };
}

test("presence requires a paired device", async () => {
  const get = createPartyPresenceGet({
    db: {} as never,
    now: () => NOW,
    authenticate: async () => null,
    limit: () => ({ allowed: true, remaining: 1 }),
  });
  assert.equal((await get(request(), context)).status, 401);
});

test("a stranger gets the same 404 as a missing party and no device is read", async () => {
  const { get, queries } = setup([
    { userId: "u2", character: { name: "Olifans" } },
  ]);
  assert.equal((await get(request(), context)).status, 404);
  assert.equal("devices" in queries, false);
});

test("a member sees who is online, offline and without a companion", async () => {
  const { get, queries } = setup(
    [
      { userId: "u1", character: { name: "Eldra" } },
      { userId: "u2", character: { name: "Olifans" } },
      { userId: "u3", character: { name: "Kael" } },
    ],
    [
      {
        userId: "u1",
        presenceAt: new Date(NOW - 4_000),
        presenceCharacter: "Eldra",
      },
      {
        userId: "u2",
        presenceAt: new Date(NOW - 90_000),
        presenceCharacter: "Olifans",
      },
    ],
  );
  const response = await get(request(), context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    members: [
      { name: "Eldra", status: "online", self: true },
      { name: "Olifans", status: "offline", self: false },
      { name: "Kael", status: "noCompanion", self: false },
    ],
  });
  assert.deepEqual((queries.members as { where: unknown }).where, {
    partyId: "p1",
    party: { isActive: true },
  });
  assert.deepEqual((queries.devices as { where: unknown }).where, {
    status: "PAIRED",
    userId: { in: ["u1", "u2", "u3"] },
  });
});
