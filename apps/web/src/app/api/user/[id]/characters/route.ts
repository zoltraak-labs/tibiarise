import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import {
  AVATAR_PHOTO_SELECT,
  withAvatarPhoto,
} from "@/services/character-images/avatar-photo";
import { getMemberFrameTiers } from "@/services/party/get-member-frame-tiers";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.email !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const characters = await prisma.character.findMany({
      where: {
        user: {
          email: id,
        },
      },
      include: { images: AVATAR_PHOTO_SELECT },
    });

    // Other users' ids stay on the server: the owner only needs to know
    // whether an earlier owner's data is still there to clear.
    // `?tiers=1` adds each character's frame tier (it loads their profiles,
    // so only callers that draw the frame ask for it).
    const tiers = request.nextUrl.searchParams.has("tiers")
      ? await getMemberFrameTiers(characters.map(({ name }) => name))
      : null;
    const payload = characters.map(
      ({ previousOwnerId, lapsedOwnerId: _lapsed, ...character }) => ({
        ...withAvatarPhoto(character),
        hasPreviousOwnerData: previousOwnerId !== null,
        ...(tiers && { frameTier: tiers.get(character.name) ?? "none" }),
      }),
    );
    return NextResponse.json(serializeBigInt(payload));
  } catch (error) {
    console.error("Error fetching user characters:", error);
    return NextResponse.json(
      { error: "Failed to fetch user characters" },
      { status: 500 },
    );
  }
}
