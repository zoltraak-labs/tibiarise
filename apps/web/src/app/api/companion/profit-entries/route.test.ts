import assert from "node:assert/strict";
import test from "node:test";
import { soloSessionKey } from "@/domains/companion/solo-session-key";
import { createProfitEntriesPost } from "./handler";

const solo = `Session data: From 2026-07-16, 01:30:00 to 2026-07-16, 02:30:00
Session: 01:00h
Raw XP Gain: 1,000,000
XP Gain: 1,500,000
Loot: 500,000
Supplies: 200,000
Balance: 300,000`;

const party = `Session data: From 2026-07-16, 10:00:00 to 2026-07-16, 11:30:00
Session: 01:30h
Loot Type: Leader
Loot: 1,000,000
Supplies: 400,001
Balance: 599,999
Gui (Leader)
	Loot: 600,000
	Supplies: 200,000
	Balance: 400,000
	Damage: 1
	Healing: 1`;

const request = (body: unknown) =>
  new Request("http://test/api/companion/profit-entries", {
    method: "POST",
    body: JSON.stringify(body),
  });

type Where = { id?: string; userId?: string; verified?: boolean };

// user-1 owns the verified character "Local Knight" on Antica. The fake
// answers like the database would for that query.
function setup({
  userId = "user-1",
  existing = false,
  price = BigInt(40_000) as bigint | null,
} = {}) {
  const created: { data: Record<string, unknown> }[] = [];
  const priceLookups: string[] = [];
  const huntLookups: string[] = [];
  const post = createProfitEntriesPost({
    db: {
      character: {
        findFirst: async ({ where }: { where: Where }) =>
          where.id === "char-1" &&
          where.userId === "user-1" &&
          where.verified === true
            ? {
                id: "char-1",
                name: "Local Knight",
                vocation: "Elite Knight",
                world: "Antica",
              }
            : null,
      },
      // lower("name") = lower($1): "Local Knight" whatever the casing.
      $queryRaw: async (_query: TemplateStringsArray, name: string) =>
        name.toLowerCase() === "local knight" ? [{ id: "char-1" }] : [],
      profitEntry: {
        create: async (args: { data: Record<string, unknown> }) => {
          if (existing) {
            throw Object.assign(new Error("dup"), { code: "P2002" });
          }
          created.push(args);
          return { id: "pe1" };
        },
      },
    } as never,
    authenticate: async () => ({ id: "device-1", userId }),
    tibiaCoinPrice: async (world) => {
      priceLookups.push(world);
      return price;
    },
    huntCharacter: async (character, huntDate) => {
      huntLookups.push(`${character.name} ${huntDate.toISOString()}`);
      return { characterLevel: 520, characterVocation: character.vocation };
    },
  });
  return { post, created, priceLookups, huntLookups };
}

const body = (extra: Record<string, unknown> = {}) => ({
  characterName: "Local Knight",
  rawSessionData: solo,
  ...extra,
});

test("saving profit requires a paired device", async () => {
  const post = createProfitEntriesPost({
    db: {} as never,
    authenticate: async () => null,
    tibiaCoinPrice: async () => null,
    huntCharacter: async () => ({
      characterLevel: null,
      characterVocation: null,
    }),
  });
  assert.equal((await post(request(body()))).status, 401);
});

test("text that is not a solo session is rejected", async () => {
  const { post, created } = setup();
  for (const rawSessionData of ["hi", party]) {
    const response = await post(request(body({ rawSessionData })));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "invalidSession" });
  }
  assert.equal(created.length, 0);
});

test("only a verified character of the device's user can get the entry", async () => {
  const unknown = setup();
  const response = await unknown.post(
    request(body({ characterName: "Someone Else" })),
  );
  assert.equal(response.status, 403);
  assert.equal(unknown.created.length, 0);

  const otherAccount = setup({ userId: "user-2" });
  assert.equal((await otherAccount.post(request(body()))).status, 403);
  assert.equal(otherAccount.created.length, 0);
});

test("a copied solo session becomes a profit entry like the site's form", async () => {
  const { post, created, priceLookups, huntLookups } = setup();
  const response = await post(request(body({ characterName: "local knight" })));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { status: "accepted", id: "pe1" });

  const data = created[0].data;
  assert.equal(data.characterId, "char-1");
  assert.equal(data.huntName, "Hunt 2026-07-16");
  assert.deepEqual(data.huntDate, new Date("2026-07-16T12:00:00.000Z"));
  assert.equal(data.huntDuration, 60);
  assert.equal(data.profit, BigInt(300_000));
  assert.equal(data.netProfit, BigInt(300_000));
  assert.equal(data.tibiaCoinValue, BigInt(0));
  assert.equal(data.preyWildcards, 0);
  assert.equal(data.boostTibiaCoins, 0);
  assert.equal(data.sessionKey, soloSessionKey(solo));
  assert.equal(data.characterLevel, 520);
  assert.equal(data.characterVocation, "Elite Knight");
  assert.deepEqual(huntLookups, ["Local Knight 2026-07-16T12:00:00.000Z"]);
  // Without wildcards or boosts no price is needed.
  assert.deepEqual(priceLookups, []);
});

test("the body the companion sends with an empty hunt name is accepted", async () => {
  const { post, created } = setup();
  // Exactly what api.rs sends when the name field is left empty.
  const response = await post(
    request({
      characterName: "Local Knight",
      rawSessionData: solo,
      huntName: null,
      preyWildcards: 0,
      boostTibiaCoins: 0,
    }),
  );
  assert.equal(response.status, 201);
  assert.equal(created[0].data.huntName, "Hunt 2026-07-16");
});

test("wildcards and boosts are charged at the character's world price", async () => {
  const { post, created, priceLookups } = setup();
  const response = await post(
    request(
      body({
        huntName: "  Asura Palace  ",
        preyWildcards: 2,
        boostTibiaCoins: 100,
      }),
    ),
  );
  assert.equal(response.status, 201);
  assert.deepEqual(priceLookups, ["Antica"]);
  const data = created[0].data;
  assert.equal(data.huntName, "Asura Palace");
  assert.equal(data.preyWildcards, 2);
  assert.equal(data.boostTibiaCoins, 100);
  assert.equal(data.preyCardsUsed, 800_000);
  assert.equal(data.boostsValue, 4_000_000);
  assert.equal(data.tibiaCoinValue, BigInt(40_000));
  assert.equal(data.netProfit, BigInt(300_000 - 800_000 - 4_000_000));
});

test("nothing is saved when the Tibia Coin price is unavailable", async () => {
  const { post, created } = setup({ price: null });
  const response = await post(request(body({ preyWildcards: 1 })));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: "tibiaCoinPriceUnavailable",
  });
  assert.equal(created.length, 0);
});

test("the same solo session saved twice answers duplicate", async () => {
  const { post } = setup({ existing: true });
  const response = await post(request(body()));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "duplicate" });
});

test("negative or fractional counts are rejected", async () => {
  const { post, created } = setup();
  assert.equal((await post(request(body({ preyWildcards: -1 })))).status, 400);
  assert.equal(
    (await post(request(body({ boostTibiaCoins: 1.5 })))).status,
    400,
  );
  assert.equal(created.length, 0);
});
