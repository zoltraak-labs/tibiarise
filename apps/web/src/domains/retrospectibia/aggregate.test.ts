import assert from "node:assert/strict";
import test from "node:test";
import { retrospectiveAccess } from "./access";
import { buildRetrospective, type RetrospectiveInput } from "./aggregate";

const NOW = new Date("2027-01-01T12:00:00.000Z");

function input(
  overrides: Partial<RetrospectiveInput> = {},
): RetrospectiveInput {
  return {
    character: {
      name: "Gui",
      world: "Antica",
      vocation: "Elite Knight",
      level: 400,
    },
    includeProfit: false,
    snapshots: [],
    events: [],
    hunts: [],
    profit: [],
    badges: [],
    now: NOW,
    ...overrides,
  };
}

function ids(overrides: Partial<RetrospectiveInput> = {}) {
  return buildRetrospective(input(overrides)).cards.map((card) => card.id);
}

test("a stranger gets neither profit nor private hunts", () => {
  assert.deepEqual(
    retrospectiveAccess({
      viewerUserId: null,
      characterUserId: "owner",
      verified: true,
      showProfitOnHome: false,
    }),
    { includeProfit: false, includePrivateHunts: false },
  );
  assert.deepEqual(
    retrospectiveAccess({
      viewerUserId: "someone-else",
      characterUserId: "owner",
      verified: true,
      showProfitOnHome: false,
    }),
    { includeProfit: false, includePrivateHunts: false },
  );
});

test("an unverified user id match is not ownership", () => {
  assert.deepEqual(
    retrospectiveAccess({
      viewerUserId: "owner",
      characterUserId: "owner",
      verified: false,
      showProfitOnHome: false,
    }),
    { includeProfit: false, includePrivateHunts: false },
  );
});

test("the verified owner sees profit and private hunts", () => {
  assert.deepEqual(
    retrospectiveAccess({
      viewerUserId: "owner",
      characterUserId: "owner",
      verified: true,
      showProfitOnHome: false,
    }),
    { includeProfit: true, includePrivateHunts: true },
  );
});

test("public profit is visible without ownership, private hunts are not", () => {
  assert.deepEqual(
    retrospectiveAccess({
      viewerUserId: null,
      characterUserId: "owner",
      verified: true,
      showProfitOnHome: true,
    }),
    { includeProfit: true, includePrivateHunts: false },
  );
});

test("nothing in the window produces no cards", () => {
  assert.deepEqual(ids(), []);
  assert.deepEqual(
    ids({
      snapshots: [
        {
          dateKey: "2025-12-31",
          date: "2025-12-31T10:00:00.000Z",
          xpGained: 50,
          spanDays: 1,
          level: 10,
          streak: 4,
        },
      ],
      events: [
        {
          type: "BOSS_DEFEATED",
          name: "Ghazbaran",
          occurredAt: "2026-12-16T00:00:00.000Z",
        },
      ],
    }),
    [],
  );
});

test("experience uses the hunting day and keeps the signed total", () => {
  const built = buildRetrospective(
    input({
      snapshots: [
        {
          // Hunting day 31 Dec 2025. Outside the window, and the level baseline.
          dateKey: "2026-01-01",
          date: "2026-01-01T09:00:00.000Z",
          xpGained: 999,
          spanDays: 1,
          level: 100,
          streak: 9,
        },
        {
          dateKey: "2026-01-02",
          date: "2026-01-02T09:00:00.000Z",
          xpGained: 1_000,
          spanDays: 1,
          level: 101,
          streak: 2,
        },
        {
          dateKey: "2026-06-02",
          date: "2026-06-02T09:00:00.000Z",
          xpGained: -40,
          spanDays: 1,
          level: 110,
          streak: 0,
        },
        {
          // Gap of missing days. Counted in the total, not as a best day.
          dateKey: "2026-06-05",
          date: "2026-06-05T09:00:00.000Z",
          xpGained: 5_000,
          spanDays: 3,
          level: 120,
          streak: null,
        },
        {
          dateKey: "2026-12-16",
          date: "2026-12-16T09:00:00.000Z",
          xpGained: 800,
          spanDays: 1,
          level: 140,
          streak: 4,
        },
        {
          // Hunting day 16 Dec 2026. Outside the window.
          dateKey: "2026-12-17",
          date: "2026-12-17T09:00:00.000Z",
          xpGained: 50_000,
          spanDays: 1,
          level: 200,
          streak: 20,
        },
      ],
    }),
  );

  assert.deepEqual(
    built.cards.map((card) => card.id),
    ["intro", "xp", "best-day", "levels", "active-days", "streak", "summary"],
  );
  const xp = built.cards.find((card) => card.id === "xp");
  const best = built.cards.find((card) => card.id === "best-day");
  const levels = built.cards.find((card) => card.id === "levels");
  const active = built.cards.find((card) => card.id === "active-days");
  const streak = built.cards.find((card) => card.id === "streak");
  assert.deepEqual(xp, {
    id: "xp",
    total: 1_000 - 40 + 5_000 + 800,
    saves: 4,
    includesGaps: true,
  });
  assert.deepEqual(best, { id: "best-day", xp: 1_000, day: "2026-01-01" });
  assert.deepEqual(levels, {
    id: "levels",
    gained: 40,
    from: 100,
    to: 140,
    anchoredBefore: true,
  });
  assert.deepEqual(active, { id: "active-days", count: 3, gapped: true });
  assert.deepEqual(streak, { id: "streak", days: 4 });
});

test("a single snapshot cannot invent a level gain, and a one-day streak is not a card", () => {
  assert.deepEqual(
    ids({
      snapshots: [
        {
          dateKey: "2026-03-02",
          date: "2026-03-02T09:00:00.000Z",
          xpGained: 10,
          spanDays: 1,
          level: 50,
          streak: 1,
        },
      ],
    }),
    ["intro", "xp", "best-day", "active-days", "summary"],
  );
});

test("levels are measured from the first snapshot when the year has no earlier row", () => {
  const levels = buildRetrospective(
    input({
      snapshots: [
        {
          dateKey: "2026-02-02",
          date: "2026-02-02T09:00:00.000Z",
          xpGained: 10,
          spanDays: 1,
          level: 10,
          streak: null,
        },
        {
          dateKey: "2026-03-02",
          date: "2026-03-02T09:00:00.000Z",
          xpGained: 10,
          spanDays: 1,
          level: 14,
          streak: null,
        },
      ],
    }),
  ).cards.find((card) => card.id === "levels");
  assert.deepEqual(levels, {
    id: "levels",
    gained: 4,
    from: 10,
    to: 14,
    anchoredBefore: false,
  });
});

test("an open server-save cycle is left out", () => {
  const built = buildRetrospective(
    input({
      now: new Date("2026-06-01T06:00:00.000Z"),
      snapshots: [
        {
          dateKey: "2026-04-02",
          date: "2026-04-02T09:00:00.000Z",
          xpGained: 100,
          spanDays: 1,
          level: 10,
          streak: 2,
        },
        {
          dateKey: "2026-12-16",
          date: "2026-12-16T09:00:00.000Z",
          xpGained: 9_000,
          spanDays: 1,
          level: 80,
          streak: 30,
        },
      ],
    }),
  );
  const xp = built.cards.find((card) => card.id === "xp");
  assert.equal(xp && xp.id === "xp" ? xp.total : null, 100);
});

test("timeline cards count only events inside the window", () => {
  const built = buildRetrospective(
    input({
      events: [
        {
          type: "BOSS_DEFEATED",
          name: "Orshabaal",
          occurredAt: "2026-02-01T00:00:00.000Z",
        },
        {
          type: "BOSS_DEFEATED",
          name: "Orshabaal",
          occurredAt: "2026-03-01T00:00:00.000Z",
        },
        {
          type: "BOSS_DEFEATED",
          name: "Morgaroth",
          occurredAt: "2026-03-02T00:00:00.000Z",
        },
        {
          type: "BOSS_DEFEATED",
          name: "Ferumbras",
          occurredAt: "2025-12-01T00:00:00.000Z",
        },
        {
          type: "ACHIEVEMENT",
          name: "Highscore",
          occurredAt: "2026-04-01T00:00:00.000Z",
        },
        {
          type: "BESTIARY_UNLOCKED",
          name: "Dragon",
          occurredAt: "2026-04-02T00:00:00.000Z",
        },
        {
          type: "BESTIARY_COMPLETED",
          name: "Dragon",
          occurredAt: "2026-04-03T00:00:00.000Z",
        },
        {
          type: "SKILL_UP",
          name: "Sword Fighting",
          occurredAt: "2026-05-01T00:00:00.000Z",
        },
        {
          type: "TREASURE_FOUND",
          name: null,
          occurredAt: "2026-05-02T00:00:00.000Z",
        },
        {
          type: "LEVEL_UP",
          name: null,
          occurredAt: "2026-05-03T00:00:00.000Z",
        },
        {
          type: "DEATH_PVE",
          name: "Dragon",
          occurredAt: "2026-05-04T00:00:00.000Z",
        },
        {
          type: "DEATH_PVP",
          name: "Enemy",
          occurredAt: "2026-05-05T00:00:00.000Z",
        },
      ],
    }),
  );
  assert.deepEqual(
    built.cards.find((card) => card.id === "bosses"),
    { id: "bosses", count: 3, topName: "Orshabaal", topCount: 2 },
  );
  assert.deepEqual(
    built.cards.find((card) => card.id === "achievement-events"),
    { id: "achievement-events", count: 1, names: ["Highscore"] },
  );
  assert.deepEqual(
    built.cards.find((card) => card.id === "bestiary"),
    { id: "bestiary", unlocked: 1, completed: 1 },
  );
  assert.ok(built.cards.some((card) => card.id === "deaths"));
});

test("profit and the gold badge are dropped unless the viewer may see profit", () => {
  const shared = {
    profit: [
      {
        huntName: "Prison",
        huntDate: "2026-07-01T12:00:00.000Z",
        netProfit: 2_000_000,
        durationMinutes: 90,
        source: "solo" as const,
        xpGained: 500_000,
      },
    ],
    badges: [
      {
        badgeId: "cacador_de_ouro",
        tier: "mestre",
        unlockedAt: "2026-08-01T00:00:00.000Z",
      },
      {
        badgeId: "presenca",
        tier: "novato",
        unlockedAt: "2026-02-01T00:00:00.000Z",
      },
      {
        badgeId: "presenca",
        tier: "cacador",
        unlockedAt: null,
      },
    ],
    snapshots: [
      {
        dateKey: "2026-02-02",
        date: "2026-02-02T09:00:00.000Z",
        xpGained: 1,
        spanDays: 1,
        level: 1,
        streak: null,
      },
    ],
  };
  const hidden = buildRetrospective(input(shared));
  assert.equal(
    hidden.cards.some((card) => card.id === "profit"),
    false,
  );
  assert.deepEqual(
    hidden.cards.find((card) => card.id === "badges"),
    {
      id: "badges",
      count: 1,
      items: [{ badgeId: "presenca", tier: "novato" }],
    },
  );

  const shown = buildRetrospective(input({ ...shared, includeProfit: true }));
  const profit = shown.cards.find((card) => card.id === "profit");
  assert.equal(profit && profit.id === "profit" ? profit.net : null, 2_000_000);
  assert.equal(profit && profit.id === "profit" ? profit.xp : null, 500_000);
  const badges = shown.cards.find((card) => card.id === "badges");
  assert.deepEqual(
    badges && badges.id === "badges"
      ? badges.items.map((item) => item.badgeId)
      : [],
    ["cacador_de_ouro", "presenca"],
  );
});

test("hunts outside the window and blank names do not become the favorite", () => {
  const hunts = buildRetrospective(
    input({
      hunts: [
        {
          huntName: "Roshamuul",
          huntDate: "2026-06-01T12:00:00.000Z",
          durationMinutes: 60,
          partyName: "Night",
          isPublic: true,
        },
        {
          huntName: "roshamuul",
          huntDate: "2026-06-02T12:00:00.000Z",
          durationMinutes: 30,
          partyName: "Night",
          isPublic: true,
        },
        {
          huntName: "",
          huntDate: "2026-06-03T12:00:00.000Z",
          durationMinutes: null,
          partyName: "Night",
          isPublic: false,
        },
        {
          huntName: "Secret",
          huntDate: "2026-12-20T12:00:00.000Z",
          durationMinutes: 999,
          partyName: "Night",
          isPublic: false,
        },
      ],
    }),
  ).cards.find((card) => card.id === "hunts");
  assert.deepEqual(hunts, {
    id: "hunts",
    count: 3,
    minutes: 90,
    favorite: "Roshamuul",
    favoriteCount: 2,
    publicCount: 2,
    privateCount: 1,
  });
});

test("the summary repeats the headline cards and nothing else", () => {
  const summary = buildRetrospective(
    input({
      snapshots: [
        {
          dateKey: "2026-03-02",
          date: "2026-03-02T09:00:00.000Z",
          xpGained: 10,
          spanDays: 1,
          level: 3,
          streak: 3,
        },
      ],
      events: [
        {
          type: "BOSS_DEFEATED",
          name: "Apprentice Sheng",
          occurredAt: "2026-03-02T10:00:00.000Z",
        },
      ],
    }),
  ).cards.find((card) => card.id === "summary");
  assert.deepEqual(summary, {
    id: "summary",
    highlights: [
      { id: "xp", total: 10 },
      { id: "active-days", count: 1 },
      { id: "streak", days: 3 },
      { id: "bosses", count: 1 },
    ],
  });
});
