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
    select: { data: true, url: true, contentType: true, updatedAt: true },
  });
  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }
  // Moved to object storage: send old links there.
  if (image.url) {
    return NextResponse.redirect(image.url, 308);
  }
  if (!image.data) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.contentType,
      // s-maxage lets the CDN cache it too, not only the browser.
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "Last-Modified": image.updatedAt.toUTCString(),
    },
  });
}
