import assert from "node:assert/strict";
import test from "node:test";
import { parseKnownNames } from "./known-names";
import type { RetrospectiveDb } from "./load-retrospective";
import { loadRetrospective } from "./load-retrospective";
import { rankInWorld } from "./world-year";

interface Recorded {
  events?: { where: { type?: { notIn: string[] } } };
  profit?: true;
  parties?: { where: Record<string, unknown> };
  snapshotIds?: string[];
}

const character = {
  id: "c1",
  name: "Gui",
  world: "Antica",
  level: 200,
  vocation: "Elite Knight",
  userId: "owner",
  verified: true,
  formerNames: ["Old Gui"],
  timelineHiddenTypes: ["DEATH_PVE", "DEATH_PVP"],
  user: { showProfitOnHome: false },
};

function fakeDb(
  options: {
    character?: typeof character | null;
    byFormerName?: typeof character | null;
    snapshots?: Array<Record<string, unknown>>;
    profit?: Array<Record<string, unknown>>;
    parties?: Array<Record<string, unknown>>;
    badges?: Array<Record<string, unknown>>;
    relatives?: Array<Record<string, unknown>>;
    canonical?: typeof character;
    looseFormerName?: boolean;
  } = {},
) {
  const recorded: Recorded = {};
  let queries = 0;
  const known = options.character === undefined ? character : options.character;
  const db = {
    $queryRaw: async () => {
      queries += 1;
      if (queries === 1) return known ? [{ id: known.id }] : [];
      if (options.looseFormerName) return [{ id: "c1" }];
      return options.relatives ?? [];
    },
    character: {
      findUnique: async (args: { where: { id: string } }) =>
        options.canonical && args.where.id === options.canonical.id
          ? options.canonical
          : (known ?? (options.looseFormerName ? character : null)),
      findFirst: async () => options.byFormerName ?? null,
    },
    dailyExperience: {
      findMany: async (args: { where: { characterId: { in: string[] } } }) => {
        recorded.snapshotIds = args.where.characterId.in;
        return (options.snapshots ?? []).map((row) => ({
          characterId: "c1",
          value: BigInt(0),
          ...row,
        }));
      },
    },
    characterEvent: {
      findMany: async (args: { where: { type?: { notIn: string[] } } }) => {
        recorded.events = args;
        return [];
      },
    },
    profitEntry: {
      findMany: async () => {
        recorded.profit = true;
        return options.profit ?? [];
      },
    },
    party: {
      findMany: async (args: { where: Record<string, unknown> }) => {
        recorded.parties = args;
        return options.parties ?? [];
      },
    },
    characterAchievement: {
      findMany: async () => options.badges ?? [],
    },
  };
  return { db: db as unknown as RetrospectiveDb, recorded };
}

/** A public party whose sessions carry a Party Hunt analyser. */
function partyWith(hunts: { huntName: string; players: string[] }[]) {
  return {
    id: "p1",
    name: "Public Party",
    slug: null,
    isPublic: true,
    members: [
      { characterId: "c1", character: { name: "Gui", formerNames: [] } },
      { characterId: "c2", character: { name: "Ally", formerNames: [] } },
    ],
    huntSessions: hunts.map((hunt, i) => ({
      id: `s${i}`,
      partyId: "p1",
      huntName: hunt.huntName,
      huntDate: new Date("2026-06-01T12:00:00.000Z"),
      duration: 60,
      loot: BigInt(0),
      supplies: BigInt(0),
      balance: BigInt(0),
      rawSessionData: [
        "Session data: From 2026-06-01, 12:00:00 to 2026-06-01, 13:00:00",
        "Session: 01:00h",
        "Loot Type: Leader",
        "Loot: 1,000",
        "Supplies: 100",
        "Balance: 900",
        ...hunt.players.flatMap((name) => [
          name,
          "\tLoot: 1,000",
          "\tSupplies: 100",
          "\tBalance: 900",
          "\tDamage: 10",
          "\tHealing: 10",
        ]),
      ].join("\n"),
      playerMappings: null,
    })),
    drops: [],
  };
}

test("an unknown name loads no private tables", async () => {
  const { db, recorded } = fakeDb({ character: null });
  assert.deepEqual(
    await loadRetrospective("Nobody", { viewerUserId: null, db }),
    { status: "not_found" },
  );
  assert.equal(recorded.profit, undefined);
  assert.equal(recorded.parties, undefined);
});

test("a former name resolves to the current character and stays empty without rows", async () => {
  const { db } = fakeDb({
    character: null,
    byFormerName: character,
  });
  const result = await loadRetrospective("Old Gui", {
    viewerUserId: null,
    db,
  });
  assert.equal(result.status, "empty");
  if (result.status === "empty") assert.equal(result.character.name, "Gui");
});

test("a stranger does not receive profit or private hunts", async () => {
  const { db, recorded } = fakeDb({
    snapshots: [
      {
        dateKey: "2026-06-02",
        date: "2026-06-02T09:00:00.000Z",
        xpGained: 100,
        spanDays: 1,
        level: 20,
        streak: 2,
      },
    ],
    parties: [
      partyWith([
        { huntName: "Library", players: ["Gui", "Ally"] },
        // Gui is in the party but not in this analyser.
        { huntName: "Prison", players: ["Ally"] },
      ]),
    ],
    profit: [
      {
        huntName: "Secret",
        huntDate: new Date("2026-06-01T12:00:00.000Z"),
        netProfit: BigInt(9_000_000),
        huntDuration: 60,
        xpGained: null,
      },
    ],
    badges: [
      {
        badgeId: "cacador_de_ouro",
        tier: "mestre",
        unlockedAt: new Date("2026-08-01T00:00:00.000Z"),
      },
      {
        badgeId: "presenca",
        tier: "novato",
        unlockedAt: new Date("2026-03-01T00:00:00.000Z"),
      },
    ],
  });

  const result = await loadRetrospective("Gui", {
    viewerUserId: "someone-else",
    db,
    now: new Date("2027-01-01T00:00:00.000Z"),
  });

  assert.equal(recorded.profit, undefined);
  assert.deepEqual(recorded.events?.where.type, {
    notIn: ["DEATH_PVE", "DEATH_PVP"],
  });
  assert.deepEqual(recorded.parties?.where, {
    isPublic: true,
    isActive: true,
    members: { some: { characterId: { in: ["c1"] } } },
  });
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  assert.equal(
    result.cards.some((card) => card.id === "profit"),
    false,
  );
  const badges = result.cards.find((card) => card.id === "badges");
  assert.deepEqual(badges && badges.id === "badges" ? badges.items : [], [
    { badgeId: "presenca", tier: "novato" },
  ]);
  assert.ok(result.cards.some((card) => card.id === "xp"));
  assert.deepEqual(
    result.cards.find((card) => card.id === "hunts"),
    {
      id: "hunts",
      count: 1,
      minutes: 60,
      favorite: "Library",
      favoriteCount: 1,
      publicCount: 1,
      privateCount: 0,
      soloCount: 0,
    },
  );
});

test("public profit is included for a stranger and private parties are not", async () => {
  const { db, recorded } = fakeDb({
    character: {
      ...character,
      user: { showProfitOnHome: true },
    },
    profit: [
      {
        huntName: "Prison",
        huntDate: new Date("2026-07-01T15:00:00.000Z"),
        netProfit: BigInt(4_000_000),
        huntDuration: 120,
        xpGained: BigInt(100),
      },
    ],
  });
  const result = await loadRetrospective("gui", {
    viewerUserId: null,
    db,
    now: new Date("2027-01-01T00:00:00.000Z"),
  });
  assert.equal(recorded.profit, true);
  assert.deepEqual(recorded.parties?.where, {
    isPublic: true,
    isActive: true,
    members: { some: { characterId: { in: ["c1"] } } },
  });
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  const profit = result.cards.find((card) => card.id === "profit");
  assert.equal(profit && profit.id === "profit" ? profit.net : null, 4_000_000);
});

test("the verified owner sees solo profit and a private party hunt", async () => {
  const { db, recorded } = fakeDb({
    parties: [
      {
        id: "p1",
        name: "Night",
        slug: null,
        isPublic: false,
        members: [
          {
            characterId: "c1",
            character: { name: "Gui", formerNames: [] },
          },
        ],
        huntSessions: [
          {
            id: "s1",
            partyId: "p1",
            huntName: "Roshamuul",
            huntDate: new Date("2026-08-01T18:00:00.000Z"),
            duration: 90,
            loot: BigInt(0),
            supplies: BigInt(0),
            balance: BigInt(3_000_000),
            rawSessionData: null,
            playerMappings: null,
          },
        ],
        drops: [],
      },
    ],
  });
  const result = await loadRetrospective("Gui", {
    viewerUserId: "owner",
    db,
    now: new Date("2027-01-01T00:00:00.000Z"),
  });
  assert.deepEqual(recorded.parties?.where, {
    members: { some: { characterId: { in: ["c1"] } } },
  });
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  const hunts = result.cards.find((card) => card.id === "hunts");
  const profit = result.cards.find((card) => card.id === "profit");
  assert.equal(hunts && hunts.id === "hunts" ? hunts.privateCount : null, 1);
  assert.equal(profit && profit.id === "profit" ? profit.net : null, 3_000_000);
});

test("a renamed character joins the series of the old name and shows the new one", async () => {
  const renamed = { ...character, id: "new", name: "Ol iv er" };
  const { db, recorded } = fakeDb({
    character: { ...character, id: "old", name: "Olifans", formerNames: [] },
    canonical: { ...renamed, formerNames: ["Olifans"] },
    relatives: [
      {
        id: "new",
        name: "Ol iv er",
        userId: "owner",
        formerNames: ["Olifans"],
        timelineHiddenTypes: [],
      },
    ],
    badges: [
      {
        badgeId: "presenca",
        tier: "veterano",
        unlockedAt: new Date("2026-08-01T00:00:00.000Z"),
      },
      {
        badgeId: "presenca",
        tier: "novato",
        unlockedAt: new Date("2026-10-01T00:00:00.000Z"),
      },
    ],
    snapshots: [
      {
        characterId: "old",
        dateKey: "2026-02-02",
        date: "2026-02-02T09:00:00.000Z",
        value: BigInt(1_100),
        xpGained: 100,
        spanDays: 1,
        level: 20,
        streak: 1,
      },
      {
        characterId: "new",
        dateKey: "2026-02-03",
        date: "2026-02-03T09:00:00.000Z",
        value: BigInt(1_150),
        xpGained: 0,
        spanDays: 1,
        level: 21,
        streak: 2,
      },
    ],
  });
  const result = await loadRetrospective("Olifans", {
    viewerUserId: null,
    db,
  });
  assert.deepEqual(recorded.snapshotIds?.sort(), ["new", "old"]);
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  assert.equal(result.character.name, "Ol iv er");
  const badges = result.cards.find((card) => card.id === "badges");
  assert.deepEqual(badges, {
    id: "badges",
    count: 1,
    items: [{ badgeId: "presenca", tier: "veterano" }],
  });
  const xp = result.cards.find((card) => card.id === "xp");
  assert.equal(xp && "total" in xp ? xp.total : null, 150);
});

test("a former name is found whatever its casing", async () => {
  const { db } = fakeDb({ character: null, looseFormerName: true });
  const result = await loadRetrospective("old gui", {
    viewerUserId: null,
    db,
  });
  assert.equal(result.status, "empty");
  if (result.status === "empty") assert.equal(result.character.name, "Gui");
});

test("the rank adds up the character's own rows and leaves them out of the others", () => {
  const rows = [
    { id: "old", vocation: "Knight", gained: 700 },
    { id: "c1", vocation: "Knight", gained: 50 },
    { id: "a", vocation: "Elite Knight", gained: 800 },
    { id: "b", vocation: "Elder Druid", gained: 700 },
    { id: "c", vocation: "Knight", gained: 10 },
  ];
  assert.deepEqual(
    rankInWorld(rows, {
      ids: ["c1", "old"],
      vocation: "Elite Knight",
      // A total measured another way must not move the place.
      gained: 9_999,
    }),
    {
      world: { place: 2, total: 4 },
      vocation: { family: "knight", place: 2, total: 3 },
    },
  );
});

test("a rename only tibia.com knows still finds the character and its world", async () => {
  const asked: string[] = [];
  const known = {
    name: "New Gui",
    formerNames: ["Gui"],
    worlds: ["Antica"],
  };
  const load = (worlds: string[]) => {
    const { db } = fakeDb({ character: null, byFormerName: character });
    return loadRetrospective("Unknown Gui", {
      viewerUserId: null,
      // Our rows answer only to the former name.
      db: {
        ...db,
        character: {
          ...db.character,
          findFirst: async (args) => {
            asked.push(args.where.formerNames.has);
            return args.where.formerNames.has === "Gui" ? character : null;
          },
        },
      } as RetrospectiveDb,
      knownNames: async () => ({ ...known, worlds }),
    });
  };
  assert.equal((await load(["Antica"])).status, "empty");
  assert.deepEqual(asked.slice(0, 3), ["Unknown Gui", "New Gui", "Gui"]);
  // Same name on a world the character never lived on: someone else.
  assert.equal((await load(["Secura"])).status, "not_found");
});

test("parseKnownNames reads TibiaData and survives junk", () => {
  assert.deepEqual(
    parseKnownNames({
      character: {
        character: {
          name: "New Gui",
          world: "Antica",
          former_names: ["Gui"],
          former_worlds: ["Secura"],
        },
      },
    }),
    { name: "New Gui", formerNames: ["Gui"], worlds: ["Antica", "Secura"] },
  );
  assert.equal(parseKnownNames({}), null);
  assert.equal(parseKnownNames(null), null);
});
