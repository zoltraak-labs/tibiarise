import assert from "node:assert/strict";
import test from "node:test";
import { huntSessionKey } from "./session-key";

const session = (leader: string, from = "2026-10-28, 19:58:02") =>
  `Session data: From ${from} to 2026-10-28, 21:40:11
Session: 01:42h
Loot Type: Market
Loot: 4,218,300
Supplies: 1,902,110
Balance: 2,316,190
${leader} (Leader)
	Loot: 4,218,300
	Supplies: 1,902,110
	Balance: 2,316,190
	Damage: 1
	Healing: 1`;

test("the same copied session always gives the same key", () => {
  assert.equal(huntSessionKey(session("Gui")), huntSessionKey(session("Gui")));
  assert.match(huntSessionKey(session("Gui")) ?? "", /^[0-9a-f]{64}$/);
});

test("whitespace around the copied text does not change the key", () => {
  assert.equal(
    huntSessionKey(`\n  ${session("Gui")}\n\n`),
    huntSessionKey(session("Gui")),
  );
});

test("another leader or another time range is another session", () => {
  assert.notEqual(
    huntSessionKey(session("Gui")),
    huntSessionKey(session("Bidu")),
  );
  assert.notEqual(
    huntSessionKey(session("Gui")),
    huntSessionKey(session("Gui", "2026-10-28, 19:58:03")),
  );
});

test("text that is not a session has no key", () => {
  assert.equal(huntSessionKey("hello"), null);
});
