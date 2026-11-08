import assert from "node:assert/strict";
import test from "node:test";
import { characterMetaStats, hasActivityForMeta } from "./index";

test("sums the newest 30 closed days and ignores losses", () => {
  const table = [
    ...Array.from({ length: 30 }, () => ({ experience: 1_000_000 })),
    { experience: 99_000_000 },
  ];
  table[1] = { experience: -500_000 };
  const stats = characterMetaStats(table, { xp: 5_000_000 });
  assert.equal(stats.recentXp, 29_000_000);
  assert.equal(stats.recentDays, 30);
  assert.equal(stats.bestDayXp, 5_000_000);
  assert.equal(hasActivityForMeta(stats), true);
});

test("a character with no gains has no activity snippet", () => {
  const stats = characterMetaStats([{ experience: 0 }], null);
  assert.equal(stats.recentXp, 0);
  assert.equal(stats.bestDayXp, null);
  assert.equal(hasActivityForMeta(stats), false);
  assert.equal(hasActivityForMeta(characterMetaStats([], null)), false);
});
