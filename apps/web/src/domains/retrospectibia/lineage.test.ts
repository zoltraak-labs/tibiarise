import assert from "node:assert/strict";
import test from "node:test";
import { consolidateSnapshots, pickCanonicalId } from "./lineage";

const snap = (characterId: string, key: string) => ({
  characterId,
  dateKey: key,
  date: `${key}T09:00:00.000Z`,
});

test("the row that lists the other as a former name is the one shown", () => {
  const rows = [
    { id: "old", name: "Olifans", userId: null, formerNames: [] },
    { id: "new", name: "Ol iv er", userId: null, formerNames: ["olifans"] },
  ];
  assert.equal(pickCanonicalId(rows, "old"), "new");
  assert.equal(pickCanonicalId(rows, "new"), "new");
});

test("a lone character stays the searched one", () => {
  const rows = [{ id: "a", name: "Gui", userId: null, formerNames: ["X"] }];
  assert.equal(pickCanonicalId(rows, "a"), "a");
});

test("the series of a renamed character join in date order", () => {
  const result = consolidateSnapshots("new", [
    snap("old", "2026-01-02"),
    snap("old", "2026-01-03"),
    snap("new", "2026-01-04"),
    snap("new", "2026-01-05"),
  ]);
  assert.deepEqual(result.keptIds.sort(), ["new", "old"]);
  assert.deepEqual(
    result.snapshots.map((s) => s.dateKey),
    ["2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05"],
  );
});

test("one shared day keeps the canonical row's snapshot", () => {
  const result = consolidateSnapshots("new", [
    snap("old", "2026-01-03"),
    snap("new", "2026-01-03"),
    snap("new", "2026-01-04"),
  ]);
  assert.equal(result.snapshots.length, 2);
  assert.equal(result.snapshots[0]?.characterId, "new");
});

test("a row that overlaps for many days is someone else and is dropped", () => {
  const result = consolidateSnapshots("new", [
    snap("new", "2026-03-01"),
    snap("new", "2026-03-02"),
    snap("new", "2026-03-03"),
    snap("new", "2026-03-04"),
    snap("other", "2026-03-01"),
    snap("other", "2026-03-02"),
    snap("other", "2026-03-03"),
    snap("other", "2026-03-04"),
  ]);
  assert.deepEqual(result.keptIds, ["new"]);
  assert.equal(result.snapshots.length, 4);
});
