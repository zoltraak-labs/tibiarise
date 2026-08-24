import assert from "node:assert/strict";
import test from "node:test";
import {
  generateBossRoomInviteCode,
  transitionBossRoom,
  validateBossMechanics,
} from "./index";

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

test("validateBossMechanics rejects timers that cannot run", () => {
  assert.equal(
    validateBossMechanics([
      {
        name: "Wave",
        intervalSeconds: 0,
        voiceAlert: "Wave now",
        preAlertSeconds: 0,
      },
    ]),
    "Mechanic intervals must be positive whole seconds.",
  );

  assert.equal(
    validateBossMechanics([
      {
        name: "Wave",
        intervalSeconds: 5,
        voiceAlert: "Wave now",
        preAlertSeconds: 5,
      },
    ]),
    "Pre-alert time must be a whole number smaller than the interval.",
  );
});

test("validateBossMechanics accepts a runnable mechanic", () => {
  assert.equal(
    validateBossMechanics([
      {
        name: "Wave",
        intervalSeconds: 60,
        voiceAlert: "Wave in five seconds",
        preAlertSeconds: 5,
      },
    ]),
    null,
  );
});
