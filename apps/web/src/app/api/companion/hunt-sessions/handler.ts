import { NextResponse } from "next/server";
import { z } from "zod";
import {
  HuntSessionValidationError,
  persistHuntSession,
} from "@/domains/party-tracking/persist-hunt-session";
import { huntSessionKey } from "@/domains/party-tracking/session-key";
import { trackServer } from "@/lib/analytics-server";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";

const bodySchema = z.object({
  partyId: z.string().min(1).max(64),
  rawSessionData: z.string().min(1).max(100_000),
  huntName: z.string().trim().min(1).max(255).optional(),
});

type HuntSessionsDependencies = {
  db: Pick<typeof prisma, "partyMember" | "huntSession">;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
  /** Product analytics: a new session was saved for this account. */
  onSaved?: (userId: string) => void;
};

/**
 * Saves a Party Hunt Analyser session the player copied while the companion
 * was running. Same rules as pasting it on the site, plus the session key so
 * copying the same analyser again saves nothing new.
 */
export function createHuntSessionsPost({
  db,
  authenticate,
  onSaved,
}: HuntSessionsDependencies) {
  return async function POST(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    const sessionKey = parsed.success
      ? huntSessionKey(parsed.data.rawSessionData)
      : null;
    if (!parsed.success || !sessionKey) {
      return NextResponse.json({ error: "invalidSession" }, { status: 400 });
    }
    const { partyId, rawSessionData } = parsed.data;

    const membership = await db.partyMember.findFirst({
      where: { partyId, userId: device.userId, party: { isActive: true } },
      select: { id: true },
    });
    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const members = await db.partyMember.findMany({
      where: { partyId },
      select: {
        character: { select: { id: true, name: true, formerNames: true } },
      },
    });

    const fromDay = rawSessionData.match(/From (\d{4}-\d{2}-\d{2})/)?.[1];
    const huntName = parsed.data.huntName ?? `Hunt ${fromDay ?? ""}`.trim();

    try {
      const session = (await persistHuntSession(
        (args) => db.huntSession.create({ ...args, select: { id: true } }),
        partyId,
        members.map((member) => ({
          characterId: member.character.id,
          name: member.character.name,
          formerNames: member.character.formerNames,
        })),
        { huntName, rawSessionData },
        { sessionKey },
      )) as { id: string };
      onSaved?.(device.userId);
      return NextResponse.json(
        { status: "accepted", id: session.id },
        { status: 201 },
      );
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json({ status: "duplicate" }, { status: 200 });
      }
      if (error instanceof HuntSessionValidationError) {
        return NextResponse.json({ error: "invalidSession" }, { status: 400 });
      }
      throw error;
    }
  };
}

type HuntListDependencies = {
  db: Pick<typeof prisma, "huntSession" | "profitEntry">;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
};

const LIST_LIMIT = 30;

/**
 * The hunts this account has saved lately, party sessions and solo profit
 * entries mixed, newest first. The app's Hunts page lists them and links each
 * to the site, which holds the details.
 */
export function createHuntSessionsGet({
  db,
  authenticate,
}: HuntListDependencies) {
  return async function GET(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [party, solo] = await Promise.all([
      db.huntSession.findMany({
        where: { party: { members: { some: { userId: device.userId } } } },
        orderBy: { createdAt: "desc" },
        take: LIST_LIMIT,
        select: {
          id: true,
          partyId: true,
          huntName: true,
          huntDate: true,
          createdAt: true,
          duration: true,
          balance: true,
          party: { select: { name: true } },
        },
      }),
      db.profitEntry.findMany({
        where: { character: { userId: device.userId } },
        orderBy: { createdAt: "desc" },
        take: LIST_LIMIT,
        select: {
          id: true,
          huntName: true,
          huntDate: true,
          createdAt: true,
          huntDuration: true,
          netProfit: true,
          character: { select: { name: true } },
        },
      }),
    ]);

    const hunts = [
      ...party.map((hunt) => ({
        id: hunt.id,
        kind: "party" as const,
        name: hunt.huntName,
        where: hunt.party.name,
        huntDate: hunt.huntDate.toISOString(),
        savedAt: hunt.createdAt.toISOString(),
        durationMinutes: hunt.duration,
        // Gold amounts fit a JS number far past what a hunt can earn.
        balance: Number(hunt.balance),
        path: `/dashboard/party/${hunt.partyId}`,
      })),
      ...solo.map((entry) => ({
        id: entry.id,
        kind: "solo" as const,
        name: entry.huntName,
        where: entry.character.name,
        huntDate: entry.huntDate.toISOString(),
        savedAt: entry.createdAt.toISOString(),
        durationMinutes: entry.huntDuration,
        balance: Number(entry.netProfit),
        path: "/dashboard/profit-manager",
      })),
    ]
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .slice(0, LIST_LIMIT);

    return NextResponse.json({ hunts });
  };
}

export const GET = createHuntSessionsGet({
  db: prisma,
  authenticate: (request) => authenticateDevice(request, prisma),
});

export const POST = createHuntSessionsPost({
  db: prisma,
  authenticate: (request) => authenticateDevice(request, prisma),
  onSaved: (userId) =>
    trackServer(userId, "hunt_logged", {
      surface: "companion",
      source: "companion",
      context: "party",
    }),
});
