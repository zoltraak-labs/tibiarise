import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { findCharacterIdByName } from "@/lib/character-name";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getSessionUserId } from "@/lib/session-user";
import { CHARACTER_PROFILE_TAG } from "@/services/character/get-character-profile";
import {
  CharacterImageError,
  type CharacterImageKind,
  processCharacterImage,
} from "@/services/character-images/process-image";
import {
  CHARACTER_IMAGES_TAG,
  characterImageUrl,
  getCharacterImageStore,
} from "@/services/character-images/storage";

const KINDS: CharacterImageKind[] = ["avatar", "banner"];

async function ownedVerifiedCharacter(name: string) {
  const userId = await getSessionUserId();
  if (!userId) return { error: "unauthorized" as const };

  const characterId = await findCharacterIdByName(prisma, name);
  const character = characterId
    ? await prisma.character.findUnique({
        where: { id: characterId },
        select: { id: true, userId: true, verified: true },
      })
    : null;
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
  const { allowed } = await rateLimit(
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

  const store = getCharacterImageStore();
  const characterId = owned.character.id;
  const slot = {
    characterId_kind: { characterId, kind: kind as CharacterImageKind },
  };
  let uploadedKey: string | null = null;

  // A moderator hid this slot. Uploading must not bring it back; only a
  // moderator's restore or delete reopens it.
  const previous = await prisma.characterImage.findUnique({
    where: slot,
    select: { id: true, status: true, storageKey: true },
  });
  if (previous?.status === "hidden") {
    return NextResponse.json({ error: "imageHidden" }, { status: 403 });
  }

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const image = await processCharacterImage(
      input,
      kind as CharacterImageKind,
    );

    // Object storage when configured; otherwise the bytes stay in Postgres.
    const stored = store
      ? await store.put({
          characterId,
          kind: kind as CharacterImageKind,
          data: image.data,
          contentType: "image/webp",
        })
      : null;
    uploadedKey = stored?.key ?? null;

    const fields = {
      width: image.width,
      height: image.height,
      data: stored ? null : new Uint8Array(image.data),
      url: stored?.url ?? null,
      storageKey: stored?.key ?? null,
    };
    let saved: { id: string; url: string | null };
    if (previous) {
      // Only replaces a still-visible row: a hide that landed during the
      // upload wins, and the new file goes away with it.
      const { count } = await prisma.characterImage.updateMany({
        where: { id: previous.id, status: "visible" },
        data: fields,
      });
      if (count === 0) {
        if (store && uploadedKey) {
          await store.delete(uploadedKey).catch(() => {});
        }
        return NextResponse.json({ error: "imageHidden" }, { status: 403 });
      }
      saved = { id: previous.id, url: fields.url };
    } else {
      saved = await prisma.characterImage.create({
        data: { characterId, kind: kind as CharacterImageKind, ...fields },
        select: { id: true, url: true },
      });
    }
    uploadedKey = null;

    // The old file is no longer referenced; a failed cleanup only leaves an
    // orphan behind, so it must not fail the upload.
    if (store && previous?.storageKey) {
      await store.delete(previous.storageKey).catch((error) => {
        console.error("Old character image cleanup failed:", error);
      });
    }

    // Expire now: the old file is already gone, so a stale profile would
    // point at a broken image.
    revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
    revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
    return NextResponse.json({ id: saved.id, url: characterImageUrl(saved) });
  } catch (error) {
    // Stored but not saved: remove the file so it doesn't linger.
    if (store && uploadedKey) {
      await store.delete(uploadedKey).catch(() => {});
    }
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

  const where = {
    characterId: owned.character.id,
    kind: kind as CharacterImageKind,
  };
  const existing = await prisma.characterImage.findMany({
    where,
    select: { status: true, storageKey: true },
  });
  // Removing a hidden image would reopen the slot for a new upload.
  if (existing.some((image) => image.status === "hidden")) {
    return NextResponse.json({ error: "imageHidden" }, { status: 403 });
  }
  await prisma.characterImage.deleteMany({
    where: { ...where, status: "visible" },
  });
  const store = getCharacterImageStore();
  if (store) {
    for (const { storageKey } of existing) {
      if (!storageKey) continue;
      await store.delete(storageKey).catch((error) => {
        console.error("Character image delete failed:", error);
      });
    }
  }
  revalidateTag(CHARACTER_PROFILE_TAG, { expire: 0 });
  revalidateTag(CHARACTER_IMAGES_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
