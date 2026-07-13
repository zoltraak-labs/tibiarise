import assert from "node:assert/strict";
import test from "node:test";
import { generateBossRoomInviteCode, transitionBossRoom } from "./index";

test("transitionBossRoom preserves elapsed time across pause", () => {
  const result = transitionBossRoom(
    {
      status: "RUNNING",
      startedAt: new Date("2026-07-12T10:00:00Z"),
      pausedAt: null,
      elapsedMs: 500,
    },
    "PAUSE",
    new Date("2026-07-12T10:00:02Z"),
  );

  assert.equal(result.status, "PAUSED");
  assert.equal(result.elapsedMs, 2500);
  assert.equal(result.startedAt, null);
});

test("transitionBossRoom makes repeated starts idempotent", () => {
  const running = {
    status: "RUNNING" as const,
    startedAt: new Date("2026-07-12T10:00:00Z"),
    pausedAt: null,
    elapsedMs: 500,
  };
  assert.equal(transitionBossRoom(running, "START", new Date()), running);
});

test("generateBossRoomInviteCode owns the public code format", () => {
  assert.equal(
    generateBossRoomInviteCode(() => 0),
    "RISE-AAAAAA",
  );
});
