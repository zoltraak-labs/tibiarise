import { NextResponse } from "next/server";
import { z } from "zod";
import { CHARACTER_EVENT_TYPES } from "@/domains/companion";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";

const eventTypes = z.array(z.enum(CHARACTER_EVENT_TYPES)).max(20);

const patchSchema = z
  .object({
    characterId: z.string().min(1).max(64).optional(),
    timelineHiddenTypes: eventTypes.optional(),
    alertsEnabled: z.boolean().optional(),
    alertTypes: eventTypes.optional(),
  })
  .strict()
  .refine((body) => !body.timelineHiddenTypes || body.characterId, {
    message: "characterId is required to change the timeline",
  });

type SettingsDependencies = {
  db: Pick<typeof prisma, "character" | "overlayConfig">;
  getUserId: () => Promise<string | null>;
};

const unique = <T>(values: T[]) => [...new Set(values)];

/** What the owner shows on the profile timeline and alerts on stream. */
export function createSettingsGet({ db, getUserId }: SettingsDependencies) {
  return async function GET() {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [characters, overlay] = await Promise.all([
      db.character.findMany({
        where: { userId, verified: true },
        select: { id: true, name: true, timelineHiddenTypes: true },
        orderBy: { level: "desc" },
      }),
      db.overlayConfig.findFirst({
        where: { userId },
        orderBy: { createdAt: "asc" },
        select: { alertsEnabled: true, alertTypes: true },
      }),
    ]);
    return NextResponse.json(
      { characters, overlay },
      { headers: { "Cache-Control": "no-store" } },
    );
  };
}

export function createSettingsPatch({ db, getUserId }: SettingsDependencies) {
  return async function PATCH(request: Request) {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const parsed = patchSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }
    const body = parsed.data;

    if (body.timelineHiddenTypes) {
      const { count } = await db.character.updateMany({
        where: { id: body.characterId, userId, verified: true },
        data: { timelineHiddenTypes: unique(body.timelineHiddenTypes) },
      });
      if (count === 0) {
        return NextResponse.json({ error: "notFound" }, { status: 404 });
      }
    }

    if (body.alertsEnabled !== undefined || body.alertTypes) {
      const { count } = await db.overlayConfig.updateMany({
        where: { userId },
        data: {
          ...(body.alertsEnabled !== undefined
            ? { alertsEnabled: body.alertsEnabled }
            : {}),
          ...(body.alertTypes ? { alertTypes: unique(body.alertTypes) } : {}),
        },
      });
      if (count === 0) {
        return NextResponse.json({ error: "noOverlay" }, { status: 404 });
      }
    }

    return new NextResponse(null, { status: 204 });
  };
}

const dependencies: SettingsDependencies = {
  db: prisma,
  getUserId: getSessionUserId,
};

export const GET = createSettingsGet(dependencies);
export const PATCH = createSettingsPatch(dependencies);
