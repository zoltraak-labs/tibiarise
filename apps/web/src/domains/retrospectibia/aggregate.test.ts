import assert from "node:assert/strict";
import test from "node:test";
import { addDays } from "@tibiarise/shared";
import { retrospectiveAccess } from "./access";
import {
  buildRetrospective,
  levelForExperience,
  type RetrospectiveInput,
  type StoryCard,
} from "./aggregate";

const NOW = new Date("2027-01-03T12:00:00.000Z");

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
          occurredAt: "2027-01-01T00:00:00.000Z",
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
          dateKey: "2027-01-01",
          date: "2027-01-01T09:00:00.000Z",
          xpGained: 800,
          spanDays: 1,
          level: 140,
          streak: 4,
        },
        {
          // Hunting day 1 Jan 2027. Outside the window.
          dateKey: "2027-01-02",
          date: "2027-01-02T09:00:00.000Z",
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
    [
      "intro",
      "xp",
      "months",
      "best-day",
      "levels",
      "active-days",
      "streak",
      "summary",
    ],
  );
  const xp = built.cards.find((card) => card.id === "xp");
  const best = built.cards.find((card) => card.id === "best-day");
  const levels = built.cards.find((card) => card.id === "levels");
  const active = built.cards.find((card) => card.id === "active-days");
  const streak = built.cards.find((card) => card.id === "streak");
  assert.deepEqual(xp, {
    id: "xp",
    total: 1_000 - 40 + 5_000 + 800,
    equivalentLevel: 9,
    saves: 4,
    includesGaps: true,
  });
  assert.deepEqual(best, {
    id: "best-day",
    xp: 1_000,
    day: "2026-01-01",
    times: null,
  });
  assert.deepEqual(levels, {
    id: "levels",
    gained: 40,
    from: 100,
    to: 140,
    anchoredBefore: true,
  });
  assert.ok(active?.id === "active-days");
  assert.equal(active.count, 3);
  assert.equal(active.gapped, true);
  assert.equal(active.weekday, null);
  assert.equal(active.heat.length, 365);
  assert.equal(active.heat[0], "2");
  assert.equal(active.heat[1], ".");
  assert.equal(active.heat[151], "0");
  assert.equal(active.heat[364], "1");
  assert.deepEqual(streak, {
    id: "streak",
    days: 4,
    end: "2026-12-31",
    ongoing: false,
    startedBefore: false,
  });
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
    ["intro", "tracking", "xp", "best-day", "active-days", "summary"],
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
          dateKey: "2027-01-01",
          date: "2027-01-01T09:00:00.000Z",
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
    built.cards.find((card) => card.id === "finds"),
    {
      id: "finds",
      bestiaryCompleted: 1,
      bestiaryUnlocked: 1,
      skills: 1,
      treasures: 1,
    },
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
          source: "party" as const,
          isPublic: true,
        },
        {
          huntName: "roshamuul",
          huntDate: "2026-06-02T12:00:00.000Z",
          durationMinutes: 30,
          source: "party" as const,
          isPublic: true,
        },
        {
          huntName: "",
          huntDate: "2026-06-03T12:00:00.000Z",
          durationMinutes: null,
          source: "party" as const,
          isPublic: false,
        },
        {
          huntName: "Secret",
          huntDate: "2027-01-20T12:00:00.000Z",
          durationMinutes: 999,
          source: "party" as const,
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
    soloCount: 0,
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
    persona: null,
  });
});

/** One snapshot per hunting day from `first`, all inside the window. */
function season(first: string, gains: number[]) {
  return gains.map((xpGained, i) => {
    const dateKey = addDays(first, i + 1);
    return {
      dateKey,
      date: `${dateKey}T09:00:00.000Z`,
      xpGained,
      spanDays: 1,
      level: 100 + i,
      streak: i + 1,
    };
  });
}

const cardOf = <Id extends StoryCard["id"]>(
  overrides: Partial<RetrospectiveInput>,
  id: Id,
) =>
  buildRetrospective(input(overrides)).cards.find(
    (card): card is Extract<StoryCard, { id: Id }> => card.id === id,
  );

test("the tracking card shows only when the records start after 1 January", () => {
  assert.deepEqual(
    cardOf({ snapshots: season("2026-08-29", [0, 5, 5]) }, "tracking"),
    { id: "tracking", since: "2026-08-29" },
  );
  assert.equal(
    cardOf({ snapshots: season("2026-01-01", [5, 5]) }, "tracking"),
    undefined,
  );
});

test("months leave the untracked part of the year null and pick the best", () => {
  const months = cardOf(
    { snapshots: season("2026-03-30", [10, 10, 50]) },
    "months",
  );
  assert.equal(months?.best, 3);
  assert.equal(months?.xp, 50);
  assert.deepEqual(months?.months.slice(0, 5), [null, null, 20, 50, null]);
});

test("the best day is measured in average days", () => {
  const best = cardOf(
    { snapshots: season("2026-03-01", [10, 10, 10, 10, 10, 10, 60]) },
    "best-day",
  );
  assert.equal(best?.times?.toFixed(1), "3.5");
});

test("a streak that reaches the last closed day is still going", () => {
  const snapshots = season("2026-03-01", [1, 1, 1]);
  assert.equal(
    cardOf({ snapshots, now: new Date("2026-03-04T12:00:00.000Z") }, "streak")
      ?.ongoing,
    true,
  );
  assert.equal(cardOf({ snapshots }, "streak")?.ongoing, false);
});

test("a rank far from the top has no card, and none without XP", () => {
  const snapshots = season("2026-03-01", [5, 5]);
  const rank = (place: number, total: number) => ({
    world: { place, total },
    vocation: null,
  });
  assert.ok(cardOf({ snapshots, rank: rank(80, 120) }, "rank"));
  assert.ok(cardOf({ snapshots, rank: rank(400, 1000) }, "rank"));
  assert.equal(cardOf({ snapshots, rank: rank(700, 1000) }, "rank"), undefined);
  assert.equal(cardOf({ snapshots, rank: rank(1, 3) }, "rank"), undefined);
  assert.equal(
    cardOf(
      { snapshots: season("2026-03-01", [-5]), rank: rank(1, 50) },
      "rank",
    ),
    undefined,
  );
});

test("the badges named are the highest tiers", () => {
  const unlockedAt = "2026-05-01T00:00:00.000Z";
  const badges = cardOf(
    {
      badges: [
        { badgeId: "presenca", tier: "novato", unlockedAt },
        { badgeId: "ascensao", tier: "cacador", unlockedAt },
        { badgeId: "elite", tier: "novato", unlockedAt },
        { badgeId: "a_grande_conta", tier: "lendario", unlockedAt },
      ],
    },
    "badges",
  );
  assert.deepEqual(badges?.items.map((item) => item.badgeId).slice(0, 2), [
    "a_grande_conta",
    "ascensao",
  ]);
});

test("captured level ups stand in only when the snapshots tell no levels", () => {
  const events = [
    { type: "LEVEL_UP", name: null, occurredAt: "2026-05-03T00:00:00.000Z" },
  ];
  assert.ok(cardOf({ events }, "level-ups"));
  assert.equal(
    cardOf({ events, snapshots: season("2026-03-01", [5, 5]) }, "level-ups"),
    undefined,
  );
});

test("private and solo hunts never change the persona", () => {
  const hunts = Array.from({ length: 30 }, (_, i) => ({
    huntName: "Roshamuul",
    huntDate: "2026-06-01T12:00:00.000Z",
    durationMinutes: 60,
    source: i % 2 ? ("solo" as const) : ("party" as const),
    isPublic: false,
  }));
  assert.equal(cardOf({ hunts }, "persona"), undefined);
  assert.equal(
    cardOf(
      { hunts: hunts.map((h) => ({ ...h, source: "party", isPublic: true })) },
      "persona",
    )?.type,
    "party_player",
  );
});

test("levelForExperience inverts the experience table", () => {
  assert.equal(levelForExperience(0), 1);
  assert.equal(levelForExperience(4_199), 7);
  assert.equal(levelForExperience(4_200), 8);
});
