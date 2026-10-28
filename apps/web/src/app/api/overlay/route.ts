import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";
import {
  OVERLAY_COLORS,
  OVERLAY_STYLES,
  type OverlayColor,
  type OverlayStyle,
  regenerateOverlayToken,
  saveOverlayConfig,
} from "@/services/overlay/overlay-config";

/** The signed-in user's overlay settings. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const config = await prisma.overlayConfig.findUnique({
    where: { userId },
    select: {
      token: true,
      characterId: true,
      style: true,
      color: true,
      blocks: true,
    },
  });
  return NextResponse.json({ config });
}

/** Saves settings for a character the user owns, or regenerates the token. */
export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (body?.action === "regenerate") {
    const regenerated = await regenerateOverlayToken(userId);
    if (!regenerated) {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ token: regenerated.token });
  }

  const characterId =
    typeof body?.characterId === "string" ? body.characterId : "";
  const style = OVERLAY_STYLES.find((value) => value === body?.style);
  const color = OVERLAY_COLORS.find((value) => value === body?.color);
  if (!characterId || !style || !color) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const owned = await prisma.character.findFirst({
    where: { id: characterId, userId },
    select: { id: true },
  });
  if (!owned) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const config = await saveOverlayConfig(userId, {
    characterId,
    style: style as OverlayStyle,
    color: color as OverlayColor,
    blocks: (body?.blocks ?? {}) as Record<string, boolean>,
  });
  return NextResponse.json({ config });
}
