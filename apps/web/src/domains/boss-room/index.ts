export type BossRoomStatus = "IDLE" | "RUNNING" | "PAUSED";
export type BossRoomAction = "START" | "PAUSE" | "RESET";

export interface BossRoomClock {
  status: BossRoomStatus;
  startedAt: Date | null;
  pausedAt: Date | null;
  elapsedMs: number;
}

export function transitionBossRoom(
  clock: BossRoomClock,
  action: BossRoomAction,
  now: Date,
): BossRoomClock {
  if (action === "START") {
    if (clock.status === "RUNNING") return clock;
    return { ...clock, status: "RUNNING", startedAt: now, pausedAt: null };
  }

  if (action === "PAUSE") {
    if (clock.status !== "RUNNING" || !clock.startedAt) return clock;
    return {
      status: "PAUSED",
      startedAt: null,
      pausedAt: now,
      elapsedMs:
        clock.elapsedMs +
        Math.max(0, now.getTime() - clock.startedAt.getTime()),
    };
  }

  return { status: "IDLE", startedAt: null, pausedAt: null, elapsedMs: 0 };
}

export function projectBossRoom(room: {
  status: string;
  startedAt: Date | null;
  pausedAt: Date | null;
  elapsedMs: number;
  mechanics: unknown[];
  bossName: string;
}) {
  return {
    status: room.status,
    startedAt: room.startedAt,
    pausedAt: room.pausedAt,
    elapsedMs: room.elapsedMs,
    mechanics: room.mechanics,
    bossName: room.bossName,
  };
}

export function generateBossRoomInviteCode(
  random: () => number = Math.random,
): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let suffix = "";
  for (let index = 0; index < 6; index++) {
    suffix += alphabet.charAt(Math.floor(random() * alphabet.length));
  }
  return `RISE-${suffix}`;
}
