import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";
import {
  CharacterImageError,
  type CharacterImageKind,
  processCharacterImage,
} from "@/services/character-images/process-image";

const KINDS: CharacterImageKind[] = ["avatar", "banner"];

async function ownedVerifiedCharacter(name: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "unauthorized" as const };

  const character = await prisma.character.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true, userId: true, verified: true },
  });
  if (!character || character.userId !== userId || !character.verified) {
    return { error: "forbidden" as const };
  }
  return { character };
}

/** Whether the signed-in user owns this verified character. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const owned = await ownedVerifiedCharacter(decodeURIComponent(name));
  return NextResponse.json({ owner: !("error" in owned) });
}

/** Owner upload of an avatar or banner for a verified character. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const { allowed } = rateLimit(
    `char-image:${getClientIp(request)}`,
    10,
    60_000,
  );
  if (!allowed) {
    return NextResponse.json({ error: "rateLimited" }, { status: 429 });
  }

  const owned = await ownedVerifiedCharacter(decodeURIComponent(name));
  if ("error" in owned) {
    return NextResponse.json(
      { error: owned.error },
      { status: owned.error === "unauthorized" ? 401 : 403 },
    );
  }

  const form = await request.formData();
  const kind = form.get("kind");
  const file = form.get("file");
  if (typeof kind !== "string" || !KINDS.includes(kind as CharacterImageKind)) {
    return NextResponse.json({ error: "invalidKind" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "missingFile" }, { status: 400 });
  }

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const image = await processCharacterImage(
      input,
      kind as CharacterImageKind,
    );
    const saved = await prisma.characterImage.upsert({
      where: {
        characterId_kind: {
          characterId: owned.character.id,
          kind: kind as CharacterImageKind,
        },
      },
      create: {
        characterId: owned.character.id,
        kind: kind as CharacterImageKind,
        width: image.width,
        height: image.height,
        data: new Uint8Array(image.data),
      },
      update: {
        width: image.width,
        height: image.height,
        data: new Uint8Array(image.data),
        status: "visible",
      },
      select: { id: true },
    });
    revalidateTag(CHARACTER_PROFILE_TAG, "max");
    return NextResponse.json({
      id: saved.id,
      url: `/api/character-image/${saved.id}`,
    });
  } catch (error) {
    if (error instanceof CharacterImageError) {
      return NextResponse.json({ error: error.code }, { status: 400 });
    }
    console.error("Character image upload failed:", error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}

/** Owner removes their avatar or banner and goes back to the default. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const owned = await ownedVerifiedCharacter(decodeURIComponent(name));
  if ("error" in owned) {
    return NextResponse.json(
      { error: owned.error },
      { status: owned.error === "unauthorized" ? 401 : 403 },
    );
  }

  const kind = request.nextUrl.searchParams.get("kind");
  if (!kind || !KINDS.includes(kind as CharacterImageKind)) {
    return NextResponse.json({ error: "invalidKind" }, { status: 400 });
  }

  await prisma.characterImage.deleteMany({
    where: {
      characterId: owned.character.id,
      kind: kind as CharacterImageKind,
    },
  });
  revalidateTag(CHARACTER_PROFILE_TAG, "max");
  return NextResponse.json({ ok: true });
}
