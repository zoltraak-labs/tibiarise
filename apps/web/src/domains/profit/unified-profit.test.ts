import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateHourlyRate,
  calculateUnifiedSummary,
  extractCharacterPartyShare,
  filterUnifiedEntries,
  groupEntriesByDay,
  soloEntryToUnified,
  type UnifiedProfitEntry,
} from "./unified-profit";

test("soloEntryToUnified converts a solo ProfitEntry properly", () => {
  const solo = soloEntryToUnified({
    id: "entry-1",
    characterId: "char-1",
    huntName: "Asura Mirror",
    huntDate: new Date("2026-10-22T14:00:00Z"),
    profit: BigInt(1010000),
    preyCardsUsed: 180000,
    boostsValue: 0,
    preyWildcards: 2,
    boostTibiaCoins: 0,
    tibiaCoinValue: BigInt(45000),
    netProfit: BigInt(830000),
    huntDuration: 60,
    xpGained: BigInt(4200000),
  });

  assert.equal(solo.id, "entry-1");
  assert.equal(solo.type, "solo");
  assert.equal(solo.huntName, "Asura Mirror");
  assert.equal(solo.huntDuration, 60);
  assert.equal(solo.netProfit, 830000);
  assert.equal(solo.grossProfit, 1010000);
  assert.equal(solo.hourlyRate, 830000);
  assert.equal(solo.xpGained, 4200000);
  assert.equal(solo.meta.preyCardsUsed, 180000);
});

test("calculateHourlyRate handles zero duration and negative profits correctly", () => {
  assert.equal(calculateHourlyRate(1000000, 60), 1000000);
  assert.equal(calculateHourlyRate(1000000, 120), 500000);
  assert.equal(calculateHourlyRate(1000000, 0), 0);
  assert.equal(calculateHourlyRate(-420000, 45), -560000);
});

test("extractCharacterPartyShare handles manual sessions and drops", () => {
  const sessions = [
    {
      id: "session-1",
      partyId: "party-1",
      huntName: "Rotten Wasteland",
      huntDate: "2026-10-22T20:00:00Z",
      duration: 120,
      balance: BigInt(9000000),
      loot: BigInt(14200000),
      party: {
        id: "party-1",
        name: "Os Brabo",
        slug: "os-brabo",
        members: [
          { characterId: "char-1", character: { name: "Elder Druid" } },
          { characterId: "char-2", character: { name: "Knight" } },
          { characterId: "char-3", character: { name: "Paladin" } },
          { characterId: "char-4", character: { name: "Sorcerer" } },
        ],
      },
    },
  ];

  const drops = [
    {
      id: "drop-1",
      partyId: "party-1",
      itemName: "Soulwar Core",
      value: BigInt(4000000),
      sold: true,
      droppedAt: "2026-10-22T22:00:00Z",
      currency: "GOLD" as const,
      party: {
        id: "party-1",
        name: "Os Brabo",
        slug: "os-brabo",
        members: [
          { characterId: "char-1" },
          { characterId: "char-2" },
          { characterId: "char-3" },
          { characterId: "char-4" },
        ],
      },
    },
  ];

  const results = extractCharacterPartyShare({
    characterId: "char-1",
    characterName: "Elder Druid",
    sessions,
    drops,
  });

  assert.equal(results.length, 2);

  // Hunt session share: 9kk / 4 = 2.25kk
  const hunt = results.find((r) => r.type === "party")!;
  assert.ok(hunt);
  assert.equal(hunt.netProfit, 2250000);
  assert.equal(hunt.hourlyRate, 1125000);
  assert.equal(hunt.meta.memberCount, 4);
  assert.equal(hunt.meta.partyName, "Os Brabo");

  // Drop share: 4kk / 4 = 1kk
  const drop = results.find((r) => r.type === "drop")!;
  assert.ok(drop);
  assert.equal(drop.netProfit, 1000000);
  assert.equal(drop.hourlyRate, 0); // drops have 0 duration
});

test("groupEntriesByDay and calculateUnifiedSummary aggregate days and modal ratios", () => {
  const entries: UnifiedProfitEntry[] = [
    {
      id: "1",
      type: "party",
      huntName: "Rotten Wasteland",
      huntDate: "2026-10-22T18:00:00Z",
      huntDay: "2026-10-22",
      huntDuration: 120,
      netProfit: 2250000,
      grossProfit: 3500000,
      xpGained: null,
      hourlyRate: 1125000,
      meta: { partyId: "p1", partyName: "Os Brabo" },
    },
    {
      id: "2",
      type: "solo",
      huntName: "Asura Mirror",
      huntDate: "2026-10-22T10:00:00Z",
      huntDay: "2026-10-22",
      huntDuration: 60,
      netProfit: 830000,
      grossProfit: 1010000,
      xpGained: 4000000,
      hourlyRate: 830000,
      meta: { preyCardsUsed: 180000 },
    },
    {
      id: "3",
      type: "solo",
      huntName: "Flimsy Lost Soul",
      huntDate: "2026-10-19T14:00:00Z",
      huntDay: "2026-10-19",
      huntDuration: 45,
      netProfit: -420000,
      grossProfit: 0,
      xpGained: 2000000,
      hourlyRate: -560000,
      meta: { boostsValue: 420000 },
    },
  ];

  const days = groupEntriesByDay(entries);
  assert.equal(days.length, 2);

  // Day 2026-10-22
  const day22 = days.find((d) => d.dateKey === "2026-10-22")!;
  assert.ok(day22);
  assert.equal(day22.partyCount, 1);
  assert.equal(day22.soloCount, 1);
  assert.equal(day22.totalNetProfit, 3080000);
  assert.equal(day22.totalDurationMinutes, 180);
  assert.equal(day22.hourlyRate, Math.round(3080000 / 3));

  // Summary
  const summary = calculateUnifiedSummary(entries);
  assert.equal(summary.totalNetProfit, 2660000);
  assert.equal(summary.partyNetProfit, 2250000);
  assert.equal(summary.soloNetProfit, 410000);
  assert.equal(summary.partyHunts, 1);
  assert.equal(summary.soloHunts, 2);
  assert.equal(summary.totalHunts, 3);
  assert.equal(summary.activeDaysCount, 2);
  assert.ok(summary.partySharePct > 80);
});

test("filterUnifiedEntries correctly filters by modality and month", () => {
  const entries: UnifiedProfitEntry[] = [
    {
      id: "1",
      type: "party",
      huntName: "Rotten",
      huntDate: "2026-10-22T18:00:00Z",
      huntDay: "2026-10-22",
      huntDuration: 120,
      netProfit: 1000000,
      grossProfit: 1000000,
      xpGained: null,
      hourlyRate: 500000,
      meta: { partyId: "p1" },
    },
    {
      id: "2",
      type: "solo",
      huntName: "Asura",
      huntDate: "2026-10-22T10:00:00Z",
      huntDay: "2026-10-22",
      huntDuration: 60,
      netProfit: 500000,
      grossProfit: 500000,
      xpGained: null,
      hourlyRate: 500000,
      meta: {},
    },
    {
      id: "3",
      type: "solo",
      huntName: "Cobalt",
      huntDate: "2026-09-15T10:00:00Z",
      huntDay: "2026-09-15",
      huntDuration: 60,
      netProfit: 400000,
      grossProfit: 400000,
      xpGained: null,
      hourlyRate: 400000,
      meta: {},
    },
  ];

  const partyOnly = filterUnifiedEntries(entries, { modality: "party" });
  assert.equal(partyOnly.length, 1);
  assert.equal(partyOnly[0].id, "1");

  const soloOnly = filterUnifiedEntries(entries, { modality: "solo" });
  assert.equal(soloOnly.length, 2);

  const octOnly = filterUnifiedEntries(entries, { month: "2026-10" });
  assert.equal(octOnly.length, 2);
});
