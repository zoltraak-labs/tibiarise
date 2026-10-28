import assert from "node:assert/strict";
import test from "node:test";
import type { CharacterProfileData } from "@/models/character-data.model";
import { riseCardArtSvg, riseCardArtUri } from "./art";
import {
  buildRiseCard,
  buildWeeklyRecap,
  nameFromRiseCardSlug,
  playedDayOf,
  riseCardSlug,
} from "./index";

function profile(
  table: Array<{ date: string; experience: number; level: number }>,
  overrides: Partial<CharacterProfileData["character"]> = {},
): CharacterProfileData {
  let total = 9_000_000_000;
  const rows = [...table].reverse().map((entry) => {
    total += entry.experience;
    return { ...entry, totalExperience: total };
  });
  return {
    character: {
      name: "Eldra Sunfire",
      level: 1842,
      world: "Antica",
      vocation: "Master Sorcerer",
      sex: "Female",
      isVerified: true,
      verifiedAt: null,
      streak: 4,
      guild: { name: "", rank: "" },
      images: { avatarUrl: null, bannerUrl: null },
      ...overrides,
    },
    experienceTable: rows.reverse(),
    bestDayEver: { xp: 38_000_000, date: "2026-10-23T03:00:12.000Z" },
    pagination: { page: 1, pageSize: 30, total: 214, hasMore: true },
    indexEligible: true,
  };
}

const WEEK = [
  { date: "2026-10-28T03:00:12.000Z", experience: 25_900_000, level: 1842 },
  { date: "2026-10-27T03:00:12.000Z", experience: -1_400_000, level: 1841 },
  { date: "2026-10-26T03:00:12.000Z", experience: 12_400_000, level: 1841 },
  { date: "2026-10-25T03:00:12.000Z", experience: 38_200_000, level: 1840 },
  { date: "2026-10-24T03:00:12.000Z", experience: 2_200_000, level: 1838 },
  { date: "2026-10-23T03:00:12.000Z", experience: 14_600_000, level: 1838 },
  { date: "2026-10-22T03:00:12.000Z", experience: 9_100_000, level: 1837 },
  { date: "2026-10-21T03:00:12.000Z", experience: 8_000_000, level: 1836 },
];

test("playedDayOf maps a server-save snapshot to the day hunted", () => {
  // A run timestamp closes the previous day.
  assert.equal(playedDayOf("2026-10-28T03:00:12.000Z"), "2026-10-27");
  assert.equal(playedDayOf("2026-11-01T03:00:12.000Z"), "2026-10-31");
  // Values that already are a hunted day pass through.
  assert.equal(playedDayOf("2026-10-27"), "2026-10-27");
  assert.equal(
    playedDayOf("2026-10-28T03:00:12.000Z", "2026-10-26"),
    "2026-10-26",
  );
});

test("buildRiseCard reads the profile the way the overlay does", () => {
  const card = buildRiseCard(profile(WEEK));
  assert.equal(card.name, "Eldra Sunfire");
  assert.equal(card.vocationKey, "sorcerer");
  assert.equal(card.streak, 4);
  assert.equal(card.trackedDays, 214);
  assert.equal(card.lastDayXp, 25_900_000);
  assert.deepEqual(card.record, { xp: 38_000_000, day: "2026-10-22" });
  assert.equal(card.observedDays, WEEK.length);
  assert.equal(card.activeDays, WEEK.length - 1);
  assert.equal(
    card.average30,
    Math.round(WEEK.reduce((sum, d) => sum + d.experience, 0) / WEEK.length),
  );
  assert.ok(card.percentToNext >= 0 && card.percentToNext <= 100);
  assert.equal(card.stars >= 0 && card.stars <= 5, true);
});

test("buildRiseCard handles a character without history or vocation", () => {
  const card = buildRiseCard(profile([], { vocation: "None", streak: 0 }));
  assert.equal(card.vocationKey, null);
  assert.equal(card.average30, 0);
  assert.equal(card.lastDayXp, null);
});

test("buildWeeklyRecap covers the last seven closed days", () => {
  const recap = buildWeeklyRecap(profile(WEEK));
  assert.ok(recap);
  if (!recap) return;
  assert.equal(recap.from, "2026-10-21");
  assert.equal(recap.to, "2026-10-27");
  assert.equal(recap.days.length, 7);
  // Level before the week comes from the eighth snapshot.
  assert.equal(recap.levelFrom, 1836);
  assert.equal(recap.levelTo, 1842);
  assert.equal(recap.levelsGained, 6);
  // Signed total: the death day counts against the week.
  assert.equal(
    recap.xp,
    WEEK.slice(0, 7).reduce((sum, d) => sum + d.experience, 0),
  );
  assert.deepEqual(recap.best, { day: "2026-10-24", xp: 38_200_000 });
  assert.equal(recap.losses, 1);
  assert.equal(recap.activeDays, 6);
});

test("buildWeeklyRecap returns null without snapshots", () => {
  assert.equal(buildWeeklyRecap(profile([])), null);
});

test("slugs round-trip names with spaces, apostrophes and the .png suffix", () => {
  for (const name of ["Eldra Sunfire", "D'Artagnan", "Xin-Zao Prime"]) {
    assert.equal(nameFromRiseCardSlug(riseCardSlug(name)), name);
    assert.equal(nameFromRiseCardSlug(`${riseCardSlug(name)}.png`), name);
  }
});

test("art is deterministic and draws a sigil per vocation", () => {
  const sorcerer = riseCardArtSvg("sorcerer");
  assert.equal(sorcerer, riseCardArtSvg("sorcerer"));
  assert.notEqual(sorcerer, riseCardArtSvg("knight"));
  for (const key of [
    "knight",
    "paladin",
    "sorcerer",
    "druid",
    "monk",
    null,
  ] as const) {
    const svg = riseCardArtSvg(key, { width: 300, height: 300 });
    assert.match(svg, /^<svg [^>]*viewBox="0 0 300 300"/);
    assert.match(svg, /<\/svg>$/);
  }
  assert.match(riseCardArtUri("druid"), /^data:image\/svg\+xml;base64,/);
});
