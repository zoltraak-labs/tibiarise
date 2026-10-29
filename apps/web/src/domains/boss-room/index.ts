import { z } from "zod";

// Client-safe: this module is imported by the room views too, so it must not
// pull in node:crypto or Prisma. Server-only secrets live in ./secrets.

export type BossRoomStatus = "IDLE" | "RUNNING" | "PAUSED";
export type BossRoomAction = "START" | "PAUSE" | "RESET";

/** elapsedMs is stored in a 32-bit Int column. */
export const BOSS_ROOM_MAX_ELAPSED_MS = 2_147_483_647;

export const BOSS_ROOM_TEXT_MAX_LENGTH = 100;
export const BOSS_ROOM_MAX_MECHANICS = 20;
export const MECHANIC_MAX_INTERVAL_SECONDS = 3600;
const DEFAULT_PRE_ALERT_SECONDS = 5;

/** A participant who stopped heartbeating for this long is gone. */
export const PARTICIPANT_TTL_MS = 30_000;
export const PARTICIPANT_HEARTBEAT_MS = 10_000;
export const PARTICIPANT_NAME_MAX = 30;
export const BOSS_ROOM_MAX_PARTICIPANTS = 50;

/** An alert that became due longer ago than this is skipped, not spoken late. */
export const MECHANIC_ALERT_TOLERANCE_MS = 1000;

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
      // Clamped so a room left running for ~25 days can't overflow the column.
      elapsedMs: Math.min(
        BOSS_ROOM_MAX_ELAPSED_MS,
        clock.elapsedMs +
          Math.max(0, now.getTime() - clock.startedAt.getTime()),
      ),
    };
  }

  if (clock.status === "IDLE" && clock.elapsedMs === 0) return clock;
  return { status: "IDLE", startedAt: null, pausedAt: null, elapsedMs: 0 };
}

/** True when a transition changed nothing, so there is nothing to persist. */
export function sameBossRoomClock(a: BossRoomClock, b: BossRoomClock) {
  return (
    a.status === b.status &&
    a.startedAt?.getTime() === b.startedAt?.getTime() &&
    a.pausedAt?.getTime() === b.pausedAt?.getTime() &&
    a.elapsedMs === b.elapsedMs
  );
}

/** Combat time at `nowMs`, a server-aligned epoch in milliseconds. */
export function bossRoomElapsedMs(
  clock: {
    status: string;
    startedAt: string | Date | null;
    elapsedMs: number;
  },
  nowMs: number,
): number {
  if (clock.status === "RUNNING" && clock.startedAt) {
    const startedAt = new Date(clock.startedAt).getTime();
    return clock.elapsedMs + Math.max(0, nowMs - startedAt);
  }
  if (clock.status === "PAUSED") return clock.elapsedMs;
  return 0;
}

/**
 * The 1-based index of the alert that is due at `elapsedMs`, or null.
 * Alert k fires preAlertSeconds before the k-th occurrence of the mechanic,
 * and stays due for MECHANIC_ALERT_TOLERANCE_MS so a 100ms clock loop can't
 * miss it. Callers speak each index once.
 */
export function dueMechanicAlert(
  mechanic: { intervalSeconds: number; preAlertSeconds: number },
  elapsedMs: number,
): number | null {
  // Rows written before validation existed may hold 0 or preAlert >= interval.
  const intervalSeconds = Math.max(1, Math.floor(mechanic.intervalSeconds));
  const preAlertSeconds = Math.min(
    Math.max(0, Math.floor(mechanic.preAlertSeconds)),
    intervalSeconds - 1,
  );
  const intervalMs = intervalSeconds * 1000;
  const preAlertMs = preAlertSeconds * 1000;

  const index = Math.floor((elapsedMs + preAlertMs) / intervalMs);
  if (index < 1) return null;
  const dueAt = index * intervalMs - preAlertMs;
  return elapsedMs - dueAt < MECHANIC_ALERT_TOLERANCE_MS ? index : null;
}

const roomText = z.string().trim().min(1).max(BOSS_ROOM_TEXT_MAX_LENGTH);

export const bossMechanicInputSchema = z
  .object({
    name: roomText,
    intervalSeconds: z.number().int().min(1).max(MECHANIC_MAX_INTERVAL_SECONDS),
    voiceAlert: roomText,
    preAlertSeconds: z.number().int().min(0).optional(),
  })
  .transform((mechanic) => ({
    name: mechanic.name,
    intervalSeconds: mechanic.intervalSeconds,
    voiceAlert: mechanic.voiceAlert,
    preAlertSeconds:
      mechanic.preAlertSeconds ??
      Math.min(DEFAULT_PRE_ALERT_SECONDS, mechanic.intervalSeconds - 1),
  }))
  // An alert at or before the previous occurrence would never fire.
  .refine((mechanic) => mechanic.preAlertSeconds < mechanic.intervalSeconds, {
    message: "preAlertSeconds must be lower than intervalSeconds",
    path: ["preAlertSeconds"],
  });

export const bossMechanicsSchema = z
  .array(bossMechanicInputSchema)
  .min(1)
  .max(BOSS_ROOM_MAX_MECHANICS);

export type BossMechanicInput = z.infer<typeof bossMechanicInputSchema>;

export const createBossRoomSchema = z.object({
  bossId: z.string().trim().max(BOSS_ROOM_TEXT_MAX_LENGTH).nullish(),
  bossName: roomText,
  mechanics: bossMechanicsSchema,
});

export const bossRoomActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("START") }),
  z.object({ action: z.literal("PAUSE") }),
  z.object({ action: z.literal("RESET") }),
  z.object({
    action: z.literal("UPDATE_MECHANICS"),
    mechanics: bossMechanicsSchema,
  }),
]);

export const participantUpdateSchema = z.object({
  name: z
    .string()
    .transform((name) => name.trim().slice(0, PARTICIPANT_NAME_MAX))
    .optional(),
  audio: z.boolean().optional(),
});

/** True when saving `next` would leave the room's mechanics as they are. */
export function sameMechanics(
  current: BossMechanicInput[],
  next: BossMechanicInput[],
) {
  return (
    current.length === next.length &&
    current.every(
      (mechanic, index) =>
        mechanic.name === next[index].name &&
        mechanic.intervalSeconds === next[index].intervalSeconds &&
        mechanic.voiceAlert === next[index].voiceAlert &&
        mechanic.preAlertSeconds === next[index].preAlertSeconds,
    )
  );
}

export interface BossMechanicProjection {
  id: string;
  name: string;
  intervalSeconds: number;
  voiceAlert: string;
  preAlertSeconds: number;
}

/**
 * The only shape of a Boss Room that leaves the server for companions. It
 * never carries hostToken. serverNow lets each companion align its clock.
 */
export interface BossRoomProjection {
  version: number;
  status: BossRoomStatus;
  startedAt: string | null;
  pausedAt: string | null;
  elapsedMs: number;
  bossName: string;
  mechanics: BossMechanicProjection[];
  serverNow: number;
}

export function projectBossRoom(
  room: {
    version: number;
    status: BossRoomStatus;
    startedAt: Date | null;
    pausedAt: Date | null;
    elapsedMs: number;
    bossName: string;
    mechanics: BossMechanicProjection[];
  },
  now: Date,
): BossRoomProjection {
  return {
    version: room.version,
    status: room.status,
    startedAt: room.startedAt?.toISOString() ?? null,
    pausedAt: room.pausedAt?.toISOString() ?? null,
    elapsedMs: room.elapsedMs,
    bossName: room.bossName,
    mechanics: room.mechanics.map((mechanic) => ({
      id: mechanic.id,
      name: mechanic.name,
      intervalSeconds: mechanic.intervalSeconds,
      voiceAlert: mechanic.voiceAlert,
      preAlertSeconds: mechanic.preAlertSeconds,
    })),
    serverNow: now.getTime(),
  };
}

/** Someone connected to a boss room, as shown in "In the room". */
export interface BossRoomParticipantProjection {
  id: string;
  name: string;
  audio: boolean;
}

const INVITE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/** Uniform index in [0, size) from Web Crypto, without modulo bias. */
function secureRandomIndex(size: number): number {
  const limit = 256 - (256 % size);
  const byte = new Uint8Array(1);
  do {
    globalThis.crypto.getRandomValues(byte);
  } while (byte[0] >= limit);
  return byte[0] % size;
}

export function generateBossRoomInviteCode(
  randomIndex: (size: number) => number = secureRandomIndex,
): string {
  let suffix = "";
  for (let index = 0; index < 6; index++) {
    suffix += INVITE_ALPHABET.charAt(randomIndex(INVITE_ALPHABET.length));
  }
  return `RISE-${suffix}`;
}
