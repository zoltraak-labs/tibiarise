import assert from "node:assert/strict";
import test from "node:test";
import {
  BOSS_ROOM_MAX_ELAPSED_MS,
  bossMechanicsSchema,
  bossRoomElapsedMs,
  dueMechanicAlert,
  generateBossRoomInviteCode,
  projectBossRoom,
  sameBossRoomClock,
  transitionBossRoom,
} from "./index";
import { secretTokenMatches } from "./secrets";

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

test("transitionBossRoom clamps elapsed time to the Int column", () => {
  const result = transitionBossRoom(
    {
      status: "RUNNING",
      startedAt: new Date("2026-01-01T00:00:00Z"),
      pausedAt: null,
      elapsedMs: 0,
    },
    "PAUSE",
    new Date("2026-03-01T00:00:00Z"),
  );
  assert.equal(result.elapsedMs, BOSS_ROOM_MAX_ELAPSED_MS);
});

test("sameBossRoomClock detects no-op transitions", () => {
  const idle = {
    status: "IDLE" as const,
    startedAt: null,
    pausedAt: null,
    elapsedMs: 0,
  };
  assert.ok(
    sameBossRoomClock(idle, transitionBossRoom(idle, "RESET", new Date())),
  );
  assert.ok(
    sameBossRoomClock(idle, transitionBossRoom(idle, "PAUSE", new Date())),
  );
  assert.ok(
    !sameBossRoomClock(idle, transitionBossRoom(idle, "START", new Date())),
  );
});

test("bossRoomElapsedMs uses the server-aligned now", () => {
  const running = {
    status: "RUNNING",
    startedAt: "2026-07-12T10:00:00.000Z",
    elapsedMs: 1000,
  };
  const serverNow = Date.parse("2026-07-12T10:00:05.000Z");
  assert.equal(bossRoomElapsedMs(running, serverNow), 6000);
  assert.equal(bossRoomElapsedMs({ ...running, status: "PAUSED" }, 0), 1000);
  assert.equal(bossRoomElapsedMs({ ...running, status: "IDLE" }, 0), 0);
});

test("dueMechanicAlert fires once per cycle, including a zero pre-alert", () => {
  const mechanic = { intervalSeconds: 30, preAlertSeconds: 5 };
  assert.equal(dueMechanicAlert(mechanic, 24_900), null);
  assert.equal(dueMechanicAlert(mechanic, 25_000), 1);
  assert.equal(dueMechanicAlert(mechanic, 25_900), 1);
  assert.equal(dueMechanicAlert(mechanic, 26_000), null);
  assert.equal(dueMechanicAlert(mechanic, 55_050), 2);

  const atOccurrence = { intervalSeconds: 10, preAlertSeconds: 0 };
  assert.equal(dueMechanicAlert(atOccurrence, 9_999), null);
  assert.equal(dueMechanicAlert(atOccurrence, 10_000), 1);

  // Legacy rows: interval 0 and preAlert >= interval still behave.
  assert.equal(
    dueMechanicAlert({ intervalSeconds: 0, preAlertSeconds: 5 }, 1000),
    1,
  );
  assert.equal(
    dueMechanicAlert({ intervalSeconds: 5, preAlertSeconds: 5 }, 1000),
    1,
  );
});

test("bossMechanicsSchema bounds timings and defaults the pre-alert below the interval", () => {
  const parsed = bossMechanicsSchema.parse([
    { name: " Wave ", intervalSeconds: 3, voiceAlert: "Wave", id: "client" },
  ]);
  assert.deepEqual(parsed, [
    {
      name: "Wave",
      intervalSeconds: 3,
      voiceAlert: "Wave",
      preAlertSeconds: 2,
    },
  ]);

  const valid = { name: "A", intervalSeconds: 10, voiceAlert: "A" };
  for (const mechanic of [
    { ...valid, intervalSeconds: 0 },
    { ...valid, intervalSeconds: 3601 },
    { ...valid, intervalSeconds: 1.5 },
    { ...valid, intervalSeconds: "10" },
    { ...valid, preAlertSeconds: 10 },
    { ...valid, preAlertSeconds: -1 },
    { ...valid, name: "x".repeat(101) },
    { ...valid, voiceAlert: "" },
  ]) {
    assert.equal(bossMechanicsSchema.safeParse([mechanic]).success, false);
  }
  assert.equal(
    bossMechanicsSchema.safeParse(Array(20).fill(valid)).success,
    true,
  );
  assert.equal(
    bossMechanicsSchema.safeParse(Array(21).fill(valid)).success,
    false,
  );
  assert.equal(bossMechanicsSchema.safeParse([]).success, false);
});

test("projectBossRoom never exposes the host token", () => {
  const projection = projectBossRoom(
    {
      version: 3,
      status: "IDLE",
      startedAt: null,
      pausedAt: null,
      elapsedMs: 0,
      bossName: "Boss",
      mechanics: [],
      hostToken: "secret",
    } as Parameters<typeof projectBossRoom>[0],
    new Date(42),
  );
  assert.equal(projection.serverNow, 42);
  assert.equal(projection.version, 3);
  assert.doesNotMatch(JSON.stringify(projection), /secret/);
});

test("generateBossRoomInviteCode draws from the full alphabet with Web Crypto", () => {
  assert.match(generateBossRoomInviteCode(), /^RISE-[A-Z0-9]{6}$/);
  assert.equal(
    generateBossRoomInviteCode((size) => size - 1),
    "RISE-999999",
  );
});

test("secretTokenMatches compares tokens of any length", () => {
  assert.ok(secretTokenMatches("abc", "abc"));
  assert.ok(!secretTokenMatches("abc", "abd"));
  assert.ok(!secretTokenMatches("abc", "abcd"));
  assert.ok(!secretTokenMatches("abc", ""));
});
