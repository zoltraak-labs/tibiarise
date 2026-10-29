import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getSessionUserId } from "@/lib/session-user";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";
import {
  hideCharacterImage,
  pendingReporterCount,
  REPORT_HIDE_THRESHOLD,
  reporterHash,
} from "@/services/character-images/moderation";
import { CHARACTER_IMAGES_TAG } from "@/services/character-images/storage";

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Visitor report. One report per reporter per image; enough distinct
 * reporters hide the image until a moderator reviews it.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ip = getClientIp(request);
  const { allowed } = await rateLimit(`char-report:${ip}`, 5, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const image = await prisma.characterImage.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!image) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  // Already out of view; nothing more a report can do.
  if (image.status === "hidden") {
    return NextResponse.json({ ok: true });
  }

  const body = (await request.json().catch(() => ({}))) as { reason?: unknown };
  const reason =
    typeof body.reason === "string" ? body.reason.slice(0, 280) : null;

  const userId = await getSessionUserId();
  const hash = reporterHash(userId ? `user:${userId}` : `ip:${ip}`);

  try {
    await prisma.characterImageReport.create({
      data: { imageId: image.id, reason, reporterHash: hash },
    });
  } catch (error) {
    // Same reporter again: the first report already counts.
    if (isUniqueConstraintViolation(error)) {
      return NextResponse.json({ ok: true });
    }
    throw error;
  }

  if ((await pendingReporterCount(image.id)) >= REPORT_HIDE_THRESHOLD) {
    await hideCharacterImage(image.id);
    revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
    revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
  }
  return NextResponse.json({ ok: true });
}
