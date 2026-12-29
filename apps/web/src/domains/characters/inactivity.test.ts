import assert from "node:assert/strict";
import test from "node:test";
import type { ExperienceTableValue } from "@/models/character-data.model";
import { daysWithoutXp, isInactive } from "./inactivity";

/** Newest first, ending on 2026-12-20. */
function table(gains: number[]): ExperienceTableValue[] {
  return gains.map((experience, index) => {
    const at = (offset: number) =>
      new Date(Date.UTC(2026, 11, 20 - index + offset))
        .toISOString()
        .slice(0, 10);
    return {
      date: at(1),
      dateKey: at(1),
      day: at(0),
      spanDays: 1,
      provisional: false,
      experience,
      totalExperience: 1000,
      level: 100,
    };
  });
}
const idle = table(Array(30).fill(0));

test("thirty days without a gain is inactive, deaths included", () => {
  assert.equal(isInactive({ experienceTable: idle }), true);
  assert.equal(
    isInactive({ experienceTable: table([...Array(29).fill(0), -50]) }),
    true,
  );
});

test("a gain in the window or in the open cycle is activity", () => {
  assert.equal(
    isInactive({ experienceTable: table([...Array(29).fill(0), 1]) }),
    false,
  );
  assert.equal(
    isInactive({ experienceTable: idle, currentCycle: table([10])[0] }),
    false,
  );
});

test("a character tracked for a few days is not called inactive", () => {
  assert.equal(isInactive({ experienceTable: table([0, 0, 0]) }), false);
});

test("days without XP count from the last active day when it is known", () => {
  const lastActive = {
    from: "2026-09-02",
    to: "2026-10-01",
    xp: 10,
    activeDays: 1,
  };
  assert.equal(daysWithoutXp({ experienceTable: idle, lastActive }), 80);
  assert.equal(daysWithoutXp({ experienceTable: idle }), 30);
});
