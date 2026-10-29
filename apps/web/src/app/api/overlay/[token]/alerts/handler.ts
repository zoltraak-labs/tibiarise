import { NextResponse } from "next/server";
import { selectAlerts } from "@/domains/companion/alert-filter";
import { prisma } from "@/lib/db";

const MAX_ALERTS = 20;
const NO_STORE = { "Cache-Control": "no-store" };

type AlertsDependencies = {
  db: Pick<typeof prisma, "overlayConfig" | "character" | "characterEvent">;
  now: () => number;
};

/**
 * Live alerts for the OBS overlay. The overlay polls with the cursor it got
 * last time; without one it gets no alerts, only a cursor, so reloading the
 * browser source never replays old events.
 */
export function createAlertsGet({ db, now }: AlertsDependencies) {
  return async function GET(
    request: Request,
    { params }: { params: Promise<{ token: string }> },
  ) {
    const { token } = await params;
    const config = await db.overlayConfig.findUnique({
      where: { token },
      select: {
        userId: true,
        characterId: true,
        alertsEnabled: true,
        alertTypes: true,
      },
    });
    if (!config) {
      return NextResponse.json(
        { error: "notFound" },
        { status: 404, headers: NO_STORE },
      );
    }

    const owned = await db.character.findFirst({
      where: { id: config.characterId, userId: config.userId },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json(
        { error: "notFound" },
        { status: 404, headers: NO_STORE },
      );
    }

    const after = new URL(request.url).searchParams.get("after");
    const afterDate = after ? new Date(after) : null;
    if (!afterDate || Number.isNaN(afterDate.getTime())) {
      return NextResponse.json(
        { alerts: [], cursor: new Date(now()).toISOString() },
        { headers: NO_STORE },
      );
    }

    const events = await db.characterEvent.findMany({
      where: {
        characterId: config.characterId,
        receivedAt: { gt: afterDate },
      },
      select: {
        id: true,
        type: true,
        name: true,
        occurredAt: true,
        receivedAt: true,
        backfill: true,
      },
      orderBy: { receivedAt: "asc" },
      take: MAX_ALERTS,
    });

    const cursor = events.length
      ? events[events.length - 1].receivedAt.toISOString()
      : afterDate.toISOString();

    return NextResponse.json(
      {
        alerts: selectAlerts(events, config).map((event) => ({
          id: event.id,
          type: event.type,
          name: event.name,
          occurredAt: event.occurredAt.toISOString(),
        })),
        cursor,
      },
      { headers: NO_STORE },
    );
  };
}

export const GET = createAlertsGet({ db: prisma, now: Date.now });
