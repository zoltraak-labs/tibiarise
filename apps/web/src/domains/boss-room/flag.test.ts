import assert from "node:assert/strict";
import test from "node:test";
import {
  BOSS_TIMERS_PATH,
  bossTimersRoute,
  withoutDisabledTools,
} from "./flag";

test("links to Boss Timers only stay while it is on", () => {
  const links = [{ href: "/tools/loot-split" }, { href: BOSS_TIMERS_PATH }];
  assert.deepEqual(withoutDisabledTools(links, false), [links[0]]);
  assert.deepEqual(withoutDisabledTools(links, true), links);
});

test("room routes answer 404 without running the handler while it is off", async () => {
  let ran = false;
  const handler = async () => {
    ran = true;
    return new Response("ok");
  };
  assert.equal((await bossTimersRoute(handler, false)()).status, 404);
  assert.equal(ran, false);
  assert.equal((await bossTimersRoute(handler, true)()).status, 200);
});
