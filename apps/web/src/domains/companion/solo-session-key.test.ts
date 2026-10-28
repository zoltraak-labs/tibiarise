import assert from "node:assert/strict";
import test from "node:test";
import { soloSessionKey } from "./solo-session-key";

const solo = `Session data: From 2026-07-16, 01:30:00 to 2026-07-16, 02:30:00
Session: 01:00h
Raw XP Gain: 1,000,000
XP Gain: 1,500,000
Loot: 500,000
Supplies: 200,000
Balance: 300,000`;

const party = `Session data: From 2026-07-16, 10:00:00 to 2026-07-16, 11:30:00
Session: 01:30h
Loot Type: Leader
Loot: 1,000,000
Supplies: 400,001
Balance: 599,999
Gui (Leader)
	Loot: 600,000
	Supplies: 200,000
	Balance: 400,000
	Damage: 1
	Healing: 1`;

test("copying the same solo session again gives the same key", () => {
  const key = soloSessionKey(solo);
  assert.match(key ?? "", /^[0-9a-f]{64}$/);
  assert.equal(soloSessionKey(`\n${solo}\n`), key);
});

test("another time range is another session", () => {
  assert.notEqual(
    soloSessionKey(solo.replace("02:30:00", "02:31:00")),
    soloSessionKey(solo),
  );
});

test("party logs and other text have no solo key", () => {
  assert.equal(soloSessionKey(party), null);
  assert.equal(soloSessionKey("my password is hunter2"), null);
});
