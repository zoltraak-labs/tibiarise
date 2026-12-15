import assert from "node:assert/strict";
import test from "node:test";
import type { RetrospectiveDb } from "./load-retrospective";
import { loadRetrospective } from "./load-retrospective";

interface Recorded {
  events?: { where: { type?: { notIn: string[] } } };
  hunts?: { where: Record<string, unknown> };
  profit?: true;
  parties?: { where: Record<string, unknown> };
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
    sessions?: Array<Record<string, unknown>>;
    profit?: Array<Record<string, unknown>>;
    parties?: Array<Record<string, unknown>>;
    badges?: Array<Record<string, unknown>>;
  } = {},
) {
  const recorded: Recorded = {};
  const known = options.character === undefined ? character : options.character;
  const db = {
    $queryRaw: async () => (known ? [{ id: known.id }] : []),
    character: {
      findUnique: async () => known,
      findFirst: async () => options.byFormerName ?? null,
    },
    dailyExperience: {
      findMany: async () => options.snapshots ?? [],
    },
    characterEvent: {
      findMany: async (args: { where: { type?: { notIn: string[] } } }) => {
        recorded.events = args;
        return [];
      },
    },
    huntSession: {
      findMany: async (args: { where: Record<string, unknown> }) => {
        recorded.hunts = args;
        return options.sessions ?? [];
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

test("an unknown name loads no private tables", async () => {
  const { db, recorded } = fakeDb({ character: null });
  assert.deepEqual(
    await loadRetrospective("Nobody", { viewerUserId: null, db }),
    { status: "not_found" },
  );
  assert.equal(recorded.profit, undefined);
  assert.equal(recorded.parties, undefined);
  assert.equal(recorded.hunts, undefined);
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
    sessions: [
      {
        huntName: "Library",
        huntDate: new Date("2026-06-01T12:00:00.000Z"),
        duration: 60,
        party: { name: "Public Party" },
      },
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
  assert.equal(recorded.parties, undefined);
  assert.deepEqual(recorded.events?.where.type, {
    notIn: ["DEATH_PVE", "DEATH_PVP"],
  });
  assert.deepEqual(recorded.hunts?.where, {
    huntDate: {
      gte: new Date("2026-01-01T00:00:00.000Z"),
      lte: new Date("2026-12-15T23:59:59.999Z"),
    },
    party: {
      isPublic: true,
      isActive: true,
      members: { some: { characterId: "c1" } },
    },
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
  assert.equal(recorded.hunts, undefined);
  assert.equal(recorded.profit, true);
  assert.deepEqual(recorded.parties?.where, {
    isPublic: true,
    isActive: true,
    members: { some: { characterId: "c1" } },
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
    members: { some: { characterId: "c1" } },
  });
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  const hunts = result.cards.find((card) => card.id === "hunts");
  const profit = result.cards.find((card) => card.id === "profit");
  assert.equal(hunts && hunts.id === "hunts" ? hunts.privateCount : null, 1);
  assert.equal(profit && profit.id === "profit" ? profit.net : null, 3_000_000);
});
