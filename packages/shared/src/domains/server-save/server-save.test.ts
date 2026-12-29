import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  closedSnapshotDateKey,
  comparisonWeek,
  daysBetween,
  isFinalObservation,
  isProvisionalSnapshot,
  lastServerSaveDay,
  liveLevelDateKey,
  nextServerSave,
  playedDay,
  serverSaveAt,
  snapshotDateKey,
  snapshotKeyOf,
} from "./index";

test("server save is 09:00 UTC in winter and 08:00 UTC in summer", () => {
  assert.equal(
    serverSaveAt("2026-01-15").toISOString(),
    "2026-01-15T09:00:00.000Z",
  );
  assert.equal(
    serverSaveAt("2026-07-15").toISOString(),
    "2026-07-15T08:00:00.000Z",
  );
});

test("server save follows the DST switch days", () => {
  // Europe moved to CET on 2026-10-25 and to CEST on 2026-03-29.
  assert.equal(
    serverSaveAt("2026-10-24").toISOString(),
    "2026-10-24T08:00:00.000Z",
  );
  assert.equal(
    serverSaveAt("2026-10-25").toISOString(),
    "2026-10-25T09:00:00.000Z",
  );
  assert.equal(
    serverSaveAt("2026-03-28").toISOString(),
    "2026-03-28T09:00:00.000Z",
  );
  assert.equal(
    serverSaveAt("2026-03-29").toISOString(),
    "2026-03-29T08:00:00.000Z",
  );
});

test("lastServerSaveDay flips exactly at 10:00 Berlin", () => {
  assert.equal(
    lastServerSaveDay(new Date("2026-10-28T08:59:59Z")),
    "2026-10-27",
  );
  assert.equal(
    lastServerSaveDay(new Date("2026-10-28T09:00:00Z")),
    "2026-10-28",
  );
  assert.equal(
    lastServerSaveDay(new Date("2026-07-15T07:59:59Z")),
    "2026-07-14",
  );
  assert.equal(
    lastServerSaveDay(new Date("2026-07-15T08:00:00Z")),
    "2026-07-15",
  );
});

test("lastServerSaveDay handles the Berlin date differing from UTC", () => {
  // 23:30 UTC on the 28th is already the 29th in Berlin, before server save.
  assert.equal(
    lastServerSaveDay(new Date("2026-10-28T23:30:00Z")),
    "2026-10-28",
  );
});

test("nextServerSave is strictly after now", () => {
  assert.equal(
    nextServerSave(new Date("2026-10-28T09:00:00Z")).toISOString(),
    "2026-10-29T09:00:00.000Z",
  );
  assert.equal(
    nextServerSave(new Date("2026-10-28T08:00:00Z")).toISOString(),
    "2026-10-28T09:00:00.000Z",
  );
});

test("snapshot keys name the server save that closes the cycle", () => {
  // Observed after the 28th's server save: the cycle closes on the 29th.
  assert.equal(snapshotDateKey(new Date("2026-10-28T11:40:00Z")), "2026-10-29");
  // The original cron's 03:00 UTC run on the 29th lands on the same key it
  // already wrote, so legacy rows and new rows line up.
  assert.equal(snapshotDateKey(new Date("2026-10-29T03:00:00Z")), "2026-10-29");
  assert.equal(playedDay("2026-10-29"), "2026-10-28");
});

test("closed and provisional snapshots", () => {
  const now = new Date("2026-10-29T12:00:00Z");
  assert.equal(closedSnapshotDateKey(now), "2026-10-29");
  assert.equal(isProvisionalSnapshot("2026-10-29", now), false);
  assert.equal(isProvisionalSnapshot("2026-10-30", now), true);
});

test("day arithmetic crosses months and years", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-10-27", "2026-10-29"), 2);
  assert.throws(() => addDays("2026-10-28T03:00:00Z", 1));
});

test("snapshotKeyOf falls back to the legacy UTC date", () => {
  assert.equal(
    snapshotKeyOf({ dateKey: "2026-10-29", date: "x" }),
    "2026-10-29",
  );
  assert.equal(
    snapshotKeyOf({ dateKey: null, date: "2026-10-29T03:01:02.000Z" }),
    "2026-10-29",
  );
});

test("the first refresh after server save closes the cycle", () => {
  // Winter: server save at 09:00 UTC. Refreshes observed at :40.
  // 08:40 UTC is the last refresh before it, 09:40 UTC the first after.
  assert.equal(isFinalObservation(new Date("2026-10-28T08:40:00Z")), false);
  assert.equal(isFinalObservation(new Date("2026-10-28T09:40:00Z")), true);
  assert.equal(isFinalObservation(new Date("2026-10-28T10:40:00Z")), false);
  // Everyone was logged out at server save, so 09:40 holds the values the
  // 28th's server save closed, like the refresh before it.
  assert.equal(snapshotDateKey(new Date("2026-10-28T08:40:00Z")), "2026-10-28");
  assert.equal(snapshotDateKey(new Date("2026-10-28T09:40:00Z")), "2026-10-28");
  assert.equal(snapshotDateKey(new Date("2026-10-28T10:40:00Z")), "2026-10-29");
  // The window is exactly one refresh period, whatever minute it runs on.
  assert.equal(snapshotDateKey(new Date("2026-10-28T09:59:59Z")), "2026-10-28");
  assert.equal(snapshotDateKey(new Date("2026-10-28T10:00:00Z")), "2026-10-29");
  // Summer: server save at 08:00 UTC.
  assert.equal(snapshotDateKey(new Date("2026-07-15T08:40:00Z")), "2026-07-15");
  assert.equal(snapshotDateKey(new Date("2026-07-15T09:40:00Z")), "2026-07-16");
});

test("comparison weeks roll on Monday after closure, including New Year", () => {
  const full = {
    weekStart: "2026-12-27",
    asOfKey: "2027-01-03",
    retainFrom: "2026-11-08",
  };
  assert.deepEqual(comparisonWeek(new Date("2027-01-03T10:00:00Z")), full);
  assert.deepEqual(comparisonWeek(new Date("2027-01-04T09:59:59Z")), full);
  assert.deepEqual(comparisonWeek(new Date("2027-01-04T10:00:00Z")), {
    weekStart: "2027-01-03",
    asOfKey: "2027-01-04",
    retainFrom: "2026-11-08",
  });
});

test("a complete played week spans seven calendar days across either DST switch", () => {
  for (const sunday of ["2026-03-29", "2026-10-25"]) {
    const at = new Date(+serverSaveAt(sunday) + 3600000);
    assert.equal(comparisonWeek(at).weekStart, addDays(sunday, -7));
    assert.equal(
      comparisonWeek(new Date(+at - 1)).asOfKey,
      addDays(sunday, -1),
    );
  }
});

test("a cycle counts as closed once its final refresh can exist", () => {
  assert.equal(
    closedSnapshotDateKey(new Date("2026-10-28T09:30:00Z")),
    "2026-10-27",
  );
  assert.equal(
    closedSnapshotDateKey(new Date("2026-10-28T10:00:00Z")),
    "2026-10-28",
  );
});

test("live levels switch cycles at save, without the highscore delay", () => {
  for (const day of ["2026-03-29", "2026-10-25", "2026-12-31"]) {
    const save = serverSaveAt(day);
    assert.equal(liveLevelDateKey(new Date(+save - 1)), day);
    assert.equal(liveLevelDateKey(save), addDays(day, 1));
    assert.equal(snapshotDateKey(save), day);
  }
});
