import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CHARACTER_EVENT_TYPES } from "@/domains/companion";
import {
  clampOpacity,
  cleanOverlayName,
  isOverlayColor,
  OVERLAY_STYLES,
  parseLayout,
} from "@/domains/overlay";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";
import {
  createOverlay,
  deleteOverlay,
  fireTestAlert,
  listOverlays,
  type OverlayConfigInput,
  regenerateOverlayToken,
  updateOverlay,
} from "@/services/overlay/overlay-config";

const eventType = z.enum(CHARACTER_EVENT_TYPES);

const configSchema = z.object({
  name: z.string().max(200).optional(),
  characterId: z.string().min(1).max(64),
  style: z.enum(OVERLAY_STYLES),
  color: z.string().refine(isOverlayColor),
  opacity: z.number().optional(),
  blocks: z.unknown().optional(),
  alertsEnabled: z.boolean().optional(),
  alertTypes: z.array(eventType).max(20).optional(),
  chatCommands: z.boolean().optional(),
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("regenerate"), id: z.string().min(1) }),
  z.object({
    action: z.literal("testAlert"),
    id: z.string().min(1),
    type: eventType,
  }),
]);

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status });

/** Validates a saved config and checks the user owns its character. */
async function readConfig(
  userId: string,
  body: unknown,
): Promise<OverlayConfigInput | null> {
  const parsed = configSchema.safeParse(body);
  if (!parsed.success) return null;
  const owned = await prisma.character.findFirst({
    where: { id: parsed.data.characterId, userId },
    select: { id: true },
  });
  if (!owned) return null;
  const data = parsed.data;
  return {
    name: cleanOverlayName(data.name),
    characterId: data.characterId,
    style: data.style,
    color: data.color.toLowerCase() as OverlayConfigInput["color"],
    opacity: clampOpacity(data.opacity),
    blocks: parseLayout(data.blocks),
    alertsEnabled: data.alertsEnabled ?? true,
    alertTypes: [...new Set(data.alertTypes ?? [])],
    chatCommands: data.chatCommands ?? false,
  };
}

/** The signed-in user's overlays. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  return json({ overlays: await listOverlays(userId) });
}

/** Creates an overlay, or runs an action (new token, test alert) on one. */
export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);

  const action = actionSchema.safeParse(body);
  if (action.success) {
    if (action.data.action === "regenerate") {
      const regenerated = await regenerateOverlayToken(userId, action.data.id);
      return regenerated
        ? json({ token: regenerated.token })
        : json({ error: "notFound" }, 404);
    }
    const fired = await fireTestAlert(userId, action.data.id, action.data.type);
    return fired ? json({ ok: true }) : json({ error: "notFound" }, 404);
  }

  const input = await readConfig(userId, body);
  if (!input) return json({ error: "invalid" }, 400);
  const overlay = await createOverlay(userId, input);
  if (!overlay) return json({ error: "limit" }, 409);
  return json({ overlay }, 201);
}

/** Saves an existing overlay; its link stays the same. */
export async function PATCH(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const input = id ? await readConfig(userId, body) : null;
  if (!input) return json({ error: "invalid" }, 400);
  const overlay = await updateOverlay(userId, id, input);
  return overlay ? json({ overlay }) : json({ error: "notFound" }, 404);
}

export async function DELETE(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  const id = request.nextUrl.searchParams.get("id") ?? "";
  return (await deleteOverlay(userId, id))
    ? new NextResponse(null, { status: 204 })
    : json({ error: "notFound" }, 404);
}
