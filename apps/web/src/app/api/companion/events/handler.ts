import { NextResponse } from "next/server";
import { z } from "zod";
import { reportCompanionActivity } from "@/domains/analytics/activity";
import {
  type AcceptEventsContext,
  acceptEventBatch,
  type EventResult,
  MAX_EVENTS_PER_BATCH,
} from "@/domains/companion";
import { trackServer } from "@/lib/analytics-server";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { type RateLimitResult, rateLimit } from "@/lib/rate-limit";

const eventSchema = z.object({
  characterName: z.string().min(1).max(64),
  type: z.string().min(1).max(32),
  occurredAt: z.string().min(1).max(40),
  name: z.string().max(200).nullish(),
  backfill: z.boolean().optional(),
});

const batchSchema = z.object({
  events: z.array(eventSchema).min(1).max(MAX_EVENTS_PER_BATCH),
});

type EventsRouteDependencies = {
  db: Pick<typeof prisma, "character" | "characterEvent" | "companionDevice">;
  now: () => number;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
  limit: (key: string) => Promise<RateLimitResult>;
  /** One structured line per batch, so support can see what a device sent. */
  log?: (line: Record<string, unknown>) => void;
  /** Product analytics: told about the real (non-import) events of a batch. */
  report?: (input: {
    userId: string;
    deviceId: string;
    appVersion: string | null;
    eventTypes: string[];
  }) => Promise<void>;
};

function batchSummary(deviceId: string, results: EventResult[]) {
  const rejected: Record<string, number> = {};
  let accepted = 0;
  let duplicate = 0;
  for (const result of results) {
    if (result.status === "accepted") accepted += 1;
    else if (result.status === "duplicate") duplicate += 1;
    else rejected[result.reason] = (rejected[result.reason] ?? 0) + 1;
  }
  return { event: "companion.events", deviceId, accepted, duplicate, rejected };
}

/** Receives the events the companion read from the player's screenshots. */
export function createEventsPost({
  db,
  now,
  authenticate,
  limit,
  log = (line) => console.info(JSON.stringify(line)),
  report,
}: EventsRouteDependencies) {
  return async function POST(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Per request, not per event: a history import sends many full batches.
    const { allowed } = await limit(`companion-events:${device.id}`);
    if (!allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const parsed = batchSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }

    const characters = await db.character.findMany({
      where: { userId: device.userId, verified: true },
      select: { id: true, name: true },
    });

    const create: AcceptEventsContext["create"] = (record) =>
      db.characterEvent.create({ data: record, select: { id: true } });

    const results = await acceptEventBatch(parsed.data.events, {
      deviceId: device.id,
      characters,
      now: now(),
      create,
    });
    log(batchSummary(device.id, results));

    const appVersion =
      request.headers.get("x-companion-version")?.slice(0, 32) ?? null;
    await db.companionDevice.update({
      where: { id: device.id },
      data: {
        lastSeenAt: new Date(now()),
        appVersion: appVersion ?? undefined,
      },
    });

    // Analytics never decides the answer: a failure here is only logged.
    const eventTypes = parsed.data.events.flatMap((event, index) =>
      results[index]?.status === "accepted" && !event.backfill
        ? [event.type]
        : [],
    );
    await report?.({
      userId: device.userId,
      deviceId: device.id,
      appVersion,
      eventTypes,
    }).catch((error) => console.error("Companion activity failed", error));

    return NextResponse.json({ results }, { status: 200 });
  };
}

export const POST = createEventsPost({
  db: prisma,
  now: Date.now,
  authenticate: (request) => authenticateDevice(request, prisma),
  limit: (key) => rateLimit(key, 60, 60_000),
  report: (input) =>
    reportCompanionActivity({ db: prisma, track: trackServer }, input),
});
