import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { findCharacterIdByName } from "@/lib/character-name";
import { prisma } from "@/lib/db";
import { getCharacterUnifiedProfit } from "@/services/profit/get-unified-profit";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const requestedName = decodeURIComponent(name);

  try {
    const session = await auth();
    const characterId = await findCharacterIdByName(prisma, requestedName);
    const character = characterId
      ? await prisma.character.findUnique({
          where: { id: characterId },
          select: {
            id: true,
            name: true,
            user: {
              select: {
                email: true,
                showProfitOnHome: true,
              },
            },
          },
        })
      : null;

    if (!character) {
      return NextResponse.json(
        { error: "Character not found" },
        { status: 404 },
      );
    }

    const isViewerOwner = Boolean(
      session?.user?.email &&
        character.user?.email &&
        session.user.email === character.user.email,
    );

    // Profit on the character profile is opt-in; require showProfitOnHome regardless of viewer
    // (owners manage private profit via /dashboard/profit-manager)
    if (!character.user?.showProfitOnHome) {
      return NextResponse.json(
        { hidden: true, message: "Profit is private for this character" },
        { status: 200 },
      );
    }

    const result = await getCharacterUnifiedProfit({
      characterId: character.id,
      isViewerOwner,
    });

    if (!result) {
      return NextResponse.json(
        { error: "Character profit not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching character profit:", error);
    return NextResponse.json(
      { error: "Failed to fetch character profit" },
      { status: 500 },
    );
  }
}
