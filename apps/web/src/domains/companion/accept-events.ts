import type { CharacterEventType } from "@prisma/client";

export const MAX_EVENTS_PER_BATCH = 50;

export const CHARACTER_EVENT_TYPES = [
  "ACHIEVEMENT",
  "BESTIARY_UNLOCKED",
  "BESTIARY_COMPLETED",
  "BOSS_DEFEATED",
  "LEVEL_UP",
  "SKILL_UP",
  "DEATH_PVE",
  "DEATH_PVP",
  "TREASURE_FOUND",
] as const satisfies readonly CharacterEventType[];

/** Clock skew tolerated between the player's PC and the server. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 120;

export interface IncomingEvent {
  characterName: string;
  type: string;
  /** In-game time from the screenshot name, ISO 8601 in UTC. */
  occurredAt: string;
  name?: string | null;
  backfill?: boolean;
}

export type EventResult =
  | { status: "accepted" }
  | { status: "duplicate" }
  | {
      status: "rejected";
      reason: "unknown_type" | "invalid_time" | "not_verified";
    };

export interface EventRecord {
  characterId: string;
  deviceId: string;
  type: CharacterEventType;
  occurredAt: Date;
  name: string | null;
  backfill: boolean;
}

export interface AcceptEventsContext {
  deviceId: string;
  /** The device owner's verified characters. */
  characters: { id: string; name: string }[];
  now: number;
  /** Inserts one event; throws a Prisma P2002 error when it already exists. */
  create: (record: EventRecord) => Promise<unknown>;
}

function isEventType(value: string): value is CharacterEventType {
  return (CHARACTER_EVENT_TYPES as readonly string[]).includes(value);
}

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2002";
}

/**
 * Stores what the companion read from the player's screenshots. Each event is
 * judged on its own, so one bad item never sinks the batch, and the app gets
 * a status per item to decide what to drop from its queue.
 */
export async function acceptEventBatch(
  events: IncomingEvent[],
  context: AcceptEventsContext,
): Promise<EventResult[]> {
  const byName = new Map(
    context.characters.map((character) => [
      character.name.toLowerCase(),
      character.id,
    ]),
  );

  const results: EventResult[] = [];
  for (const event of events) {
    if (!isEventType(event.type)) {
      results.push({ status: "rejected", reason: "unknown_type" });
      continue;
    }

    const occurredAt = new Date(event.occurredAt);
    if (
      Number.isNaN(occurredAt.getTime()) ||
      occurredAt.getTime() > context.now + FUTURE_TOLERANCE_MS
    ) {
      results.push({ status: "rejected", reason: "invalid_time" });
      continue;
    }

    const characterId = byName.get(event.characterName.trim().toLowerCase());
    if (!characterId) {
      results.push({ status: "rejected", reason: "not_verified" });
      continue;
    }

    const name = event.name?.trim().slice(0, MAX_NAME_LENGTH) || null;
    try {
      await context.create({
        characterId,
        deviceId: context.deviceId,
        type: event.type,
        occurredAt,
        name,
        backfill: event.backfill === true,
      });
      results.push({ status: "accepted" });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      results.push({ status: "duplicate" });
    }
  }
  return results;
}
