import { type NextRequest, NextResponse } from "next/server";
import { getAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/db";

/** Serves an image whatever its status, so moderators can review hidden ones. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getAdminEmail())) {
    return new NextResponse("Not found", { status: 404 });
  }

  const { id } = await params;
  const image = await prisma.characterImage.findUnique({
    where: { id },
    select: { data: true, url: true, contentType: true },
  });
  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (image.data) {
    return new NextResponse(new Uint8Array(image.data), {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "private, no-store",
      },
    });
  }
  if (image.url) {
    return NextResponse.redirect(image.url, 307);
  }
  return new NextResponse("Not found", { status: 404 });
}
