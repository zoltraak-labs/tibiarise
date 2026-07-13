import assert from "node:assert";
import { test } from "node:test";
import {
  buildSnapshotRows,
  classifyWorldFetch,
  computeXpGained,
  getDayKey,
  type HighscoreSnapshotInput,
} from "./experience-ingest.js";

test("getDayKey formats date to YYYY-MM-DD UTC", () => {
  const date = new Date("2026-06-30T15:45:00.000Z");
  assert.strictEqual(getDayKey(date), "2026-06-30");

  const newYearDate = new Date("2027-01-01T00:00:00.000Z");
  assert.strictEqual(getDayKey(newYearDate), "2027-01-01");
});

test("computeXpGained calculates signed delta (positive gain)", () => {
  const result = computeXpGained(10500n, 10000n);
  assert.strictEqual(result, 500n);
});

test("computeXpGained calculates signed delta on death (negative gain)", () => {
  const result = computeXpGained(9500n, 10000n);
  assert.strictEqual(result, -500n);
});

test("computeXpGained returns 0n when prior is undefined", () => {
  const result = computeXpGained(10000n, undefined);
  assert.strictEqual(result, 0n);
});

test("classifyWorldFetch handles all pages succeeding", () => {
  const outcomes = [{ ok: true }, { ok: true }, { ok: true }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "success",
    failedPages: 0,
    totalPages: 3,
  });
});

test("classifyWorldFetch handles partial page failures", () => {
  const outcomes = [{ ok: true }, { ok: false }, { ok: true }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "partial",
    failedPages: 1,
    totalPages: 3,
  });
});

test("classifyWorldFetch handles total page failures", () => {
  const outcomes = [{ ok: false }, { ok: false }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "failed",
    failedPages: 2,
    totalPages: 2,
  });
});

test("classifyWorldFetch handles empty outcomes as failed", () => {
  const result = classifyWorldFetch([]);
  assert.deepStrictEqual(result, {
    status: "failed",
    failedPages: 0,
    totalPages: 0,
  });
});

test("buildSnapshotRows filters out characters already having today's dateKey", () => {
  const runDate = new Date("2026-06-30T12:00:00.000Z");
  const highscores: HighscoreSnapshotInput[] = [
    { characterId: "char-1", name: "Player One", value: 10000n, level: 50 },
    { characterId: "char-2", name: "Player Two", value: 20000n, level: 100 },
  ];
  const lastExpMap = new Map<string, bigint>([
    ["char-1", 9000n],
    ["char-2", 19500n],
  ]);
  const todayDateKeys = new Set<string>(["char-1"]); // char-1 already processed

  const rows = buildSnapshotRows({
    highscores,
    lastExpMap,
    todayDateKeys,
    world: "Antica",
    runDate,
  });

  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].characterId, "char-2");
  assert.strictEqual(rows[0].value, 20000n);
  assert.strictEqual(rows[0].dateKey, "2026-06-30");
  assert.strictEqual(rows[0].xpGained, 500n);
  assert.strictEqual(rows[0].world, "Antica");
});

test("buildSnapshotRows computes signed xpGained (positive, negative/death, and no-prior cases)", () => {
  const runDate = new Date("2026-06-30T12:00:00.000Z");
  const highscores: HighscoreSnapshotInput[] = [
    { characterId: "char-1", name: "Gainer", value: 10500n, level: 50 },
    { characterId: "char-2", name: "Dier", value: 9500n, level: 40 },
    { characterId: "char-3", name: "Newbie", value: 1000n, level: 10 },
  ];
  const lastExpMap = new Map<string, bigint>([
    ["char-1", 10000n],
    ["char-2", 10000n],
  ]);
  const todayDateKeys = new Set<string>();

  const rows = buildSnapshotRows({
    highscores,
    lastExpMap,
    todayDateKeys,
    world: "Antica",
    runDate,
  });

  assert.strictEqual(rows.length, 3);

  // Gainer (positive)
  const gainerRow = rows.find((r) => r.characterId === "char-1");
  assert.ok(gainerRow);
  assert.strictEqual(gainerRow.xpGained, 500n);

  // Dier (negative)
  const dierRow = rows.find((r) => r.characterId === "char-2");
  assert.ok(dierRow);
  assert.strictEqual(dierRow.xpGained, -500n);

  // Newbie (no-prior)
  const newbieRow = rows.find((r) => r.characterId === "char-3");
  assert.ok(newbieRow);
  assert.strictEqual(newbieRow.xpGained, 0n);
});
