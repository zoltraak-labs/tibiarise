import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import {
  AVATAR_PHOTO_SELECT,
  withAvatarPhoto,
} from "@/services/character-images/avatar-photo";

export async function GET(
  _request: NextRequest,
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

    return NextResponse.json(serializeBigInt(characters.map(withAvatarPhoto)));
  } catch (error) {
    console.error("Error fetching user characters:", error);
    return NextResponse.json(
      { error: "Failed to fetch user characters" },
      { status: 500 },
    );
  }
}
