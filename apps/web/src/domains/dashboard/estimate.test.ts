import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateXp, levelSince, levelXp } from "./estimate";

const at = (day: string) => new Date(`${day}T12:00:00Z`);
const hunt = (day: string, xp: number, savedAt = at(day)) => ({
  day,
  xp,
  savedAt,
});

describe("estimateXp", () => {
  it("adds the hunts since the level was first seen to its minimum", () => {
    const result = estimateXp({
      level: 187,
      since: at("2026-12-20"),
      exact: null,
      hunts: [hunt("2026-12-19", 500), hunt("2026-12-21", 700)],
    });
    assert.equal(result.xp, levelXp(187) + 700);
  });

  it("stays below the next level", () => {
    const result = estimateXp({
      level: 187,
      since: at("2026-12-20"),
      exact: null,
      hunts: [hunt("2026-12-21", 1_000_000_000)],
    });
    assert.equal(result.xp, levelXp(188) - 1);
  });

  it("starts from the typed XP and counts only hunts saved after it", () => {
    const typed = at("2026-12-22");
    const result = estimateXp({
      level: 187,
      since: at("2026-12-20"),
      exact: { xp: levelXp(187) + 10_000, at: typed },
      hunts: [
        hunt("2026-12-21", 500),
        hunt("2026-12-22", 800, at("2026-12-23")),
      ],
    });
    assert.equal(result.xp, levelXp(187) + 10_800);
    assert.equal(result.exactAt, typed);
  });

  it("drops a typed XP that is not of the confirmed level", () => {
    const result = estimateXp({
      level: 188,
      since: null,
      exact: { xp: levelXp(187) + 10, at: at("2026-12-22") },
      hunts: [],
    });
    assert.deepEqual(result, { xp: levelXp(188), exactAt: null });
  });
});

describe("levelSince", () => {
  it("looks only at the run that ends now", () => {
    const reading = (day: string, level: number) => ({
      level,
      observedAt: at(day),
    });
    assert.deepEqual(
      levelSince(187, [
        reading("2026-12-18", 187),
        reading("2026-12-19", 186),
        reading("2026-12-20", 187),
        reading("2026-12-21", 187),
      ]),
      at("2026-12-20"),
    );
    assert.equal(levelSince(190, [reading("2026-12-21", 187)]), null);
  });
});
