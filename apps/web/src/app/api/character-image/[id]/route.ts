import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** Serves a visible character image. Hidden images return 404. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const image = await prisma.characterImage.findFirst({
    where: { id, status: "visible" },
    select: { data: true, contentType: true, updatedAt: true },
  });
  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Last-Modified": image.updatedAt.toUTCString(),
    },
  });
}
