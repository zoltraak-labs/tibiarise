import assert from "node:assert/strict";
import test from "node:test";
import { damageShare, perHour, sessionHours } from "./session-stats";

test("sessionHours reads the analyzer duration", () => {
  assert.equal(sessionHours("02:00h"), 2);
  assert.equal(sessionHours("01:30h"), 1.5);
  assert.equal(sessionHours("00:45h"), 0.75);
  assert.equal(sessionHours(""), 0);
  assert.equal(sessionHours("soon"), 0);
});

test("perHour divides by session hours and guards zero", () => {
  assert.equal(perHour(3_000_000, 1.5), 2_000_000);
  assert.equal(perHour(-900_000, 2), -450_000);
  assert.equal(perHour(1_000_000, 0), 0);
});

test("damageShare is the player's fraction of party damage", () => {
  assert.equal(damageShare(250, 1000), 0.25);
  assert.equal(damageShare(0, 0), 0);
});
