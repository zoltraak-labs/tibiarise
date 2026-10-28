import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

/** Visitor report. Reports queue for review; the image stays visible until hidden. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { allowed } = rateLimit(
    `char-report:${getClientIp(request)}`,
    5,
    60_000,
  );
  if (!allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const image = await prisma.characterImage.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!image) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { reason?: unknown };
  const reason =
    typeof body.reason === "string" ? body.reason.slice(0, 280) : null;

  await prisma.characterImageReport.create({
    data: { imageId: image.id, reason },
  });
  return NextResponse.json({ ok: true });
}
