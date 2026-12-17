import assert from "node:assert/strict";
import test from "node:test";
import { createMeGet } from "./handler";

const request = () => new Request("http://test/api/companion/me");

test("me requires a paired device", async () => {
  const get = createMeGet({ db: {} as never, authenticate: async () => null });
  assert.equal((await get(request())).status, 401);
});

test("me lists only verified characters and active parties of the device owner", async () => {
  const queries: Record<string, unknown> = {};
  const get = createMeGet({
    db: {
      character: {
        findMany: async (args: unknown) => {
          queries.character = args;
          return [
            {
              name: "Gui",
              world: "Descubra",
              vocation: "Master Sorcerer",
              level: 1368,
            },
          ];
        },
      },
      partyMember: {
        findMany: async (args: unknown) => {
          queries.partyMember = args;
          return [
            { party: { id: "p1", name: "G.O.L.D", _count: { members: 4 } } },
          ];
        },
      },
      user: { findUnique: async () => ({ email: "a@example.test" }) },
    } as never,
    partyLive: async () => false,
    authenticate: async () => ({ id: "device-1", userId: "user-1" }),
  });

  const response = await get(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    characters: [
      {
        name: "Gui",
        world: "Descubra",
        vocation: "Master Sorcerer",
        level: 1368,
      },
    ],
    features: { partyLive: false },
    parties: [{ id: "p1", name: "G.O.L.D", memberCount: 4 }],
  });
  assert.deepEqual((queries.character as { where: unknown }).where, {
    userId: "user-1",
    verified: true,
  });
  assert.deepEqual((queries.partyMember as { where: unknown }).where, {
    userId: "user-1",
    party: { isActive: true },
  });
});

test("me leaves the pet out with Riselings off and sends null without a pet", async () => {
  const db = {
    character: { findMany: async () => [] },
    partyMember: { findMany: async () => [] },
    user: { findUnique: async () => ({ email: "a@example.test" }) },
    pet: { findFirst: async () => null },
  } as never;
  const authenticate = async () => ({ id: "d", userId: "u" });
  const partyLive = async () => false;

  const off = await createMeGet({
    db,
    authenticate,
    partyLive,
    riselings: () => false,
  })(request());
  assert.equal("pet" in (await off.json()), false);

  const on = await createMeGet({
    db,
    authenticate,
    partyLive,
    riselings: () => true,
  })(request());
  assert.equal((await on.json()).pet, null);
});

test("me says Party Live is on only for the people the flag covers", async () => {
  const get = (email: string | null) =>
    createMeGet({
      db: {
        character: { findMany: async () => [] },
        partyMember: { findMany: async () => [] },
        user: { findUnique: async () => (email ? { email } : null) },
      } as never,
      riselings: () => false,
      partyLive: async (who) => who === "in@example.test",
      authenticate: async () => ({ id: "d", userId: "u" }),
    })(request()).then((response) => response.json());

  assert.equal((await get("in@example.test")).features.partyLive, true);
  assert.equal((await get("out@example.test")).features.partyLive, false);
  assert.equal((await get(null)).features.partyLive, false);
});
