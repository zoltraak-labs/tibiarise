import { createHmac } from "node:crypto";
import { prisma } from "@/lib/db";
import { getCharacterImageStore } from "./storage";

/** Distinct reporters, counted since the last moderation decision, that hide an image. */
export const REPORT_HIDE_THRESHOLD = 3;

/**
 * Salted hash that identifies a reporter without storing who they are. Keyed
 * by the user id when signed in, by IP otherwise.
 */
export function reporterHash(identity: string): string {
  const salt =
    process.env.REPORT_HASH_SALT ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (!salt) {
    throw new Error("REPORT_HASH_SALT (or AUTH_SECRET) must be set");
  }
  return createHmac("sha256", salt).update(identity).digest("hex");
}

/** Distinct reporters since the image was last hidden or restored. */
export async function pendingReporterCount(imageId: string): Promise<number> {
  const image = await prisma.characterImage.findUnique({
    where: { id: imageId },
    select: { moderatedAt: true },
  });
  if (!image) return 0;
  return prisma.characterImageReport.count({
    where: {
      imageId,
      reporterHash: { not: null },
      ...(image.moderatedAt ? { createdAt: { gt: image.moderatedAt } } : {}),
    },
  });
}

/**
 * Hides an image and takes its file out of public storage. The bytes move to
 * Postgres first, where only a moderator can see them, so a restore is still
 * possible. If they can't be copied the file is deleted anyway: hiding wins
 * over keeping a restorable copy.
 */
export async function hideCharacterImage(imageId: string): Promise<boolean> {
  const row = await prisma.characterImage.findUnique({
    where: { id: imageId },
    select: { status: true, url: true, storageKey: true },
  });
  if (!row) return false;

  // Stops our routes and queries from serving it right away.
  await prisma.characterImage.updateMany({
    where: { id: imageId, status: "visible" },
    data: { status: "hidden", moderatedAt: new Date() },
  });
  if (!row.url) return true;

  let data: Uint8Array<ArrayBuffer> | null = null;
  try {
    const response = await fetch(row.url, { cache: "no-store" });
    if (response.ok) data = new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    console.error("Hidden image copy failed:", error);
  }

  // Conditional on the URL: a concurrent hide that already moved the file
  // must not have its copy overwritten.
  await prisma.characterImage.updateMany({
    where: { id: imageId, url: row.url },
    data: {
      url: null,
      storageKey: null,
      ...(data ? { data } : {}),
    },
  });

  const store = getCharacterImageStore();
  if (store && row.storageKey) {
    await store.delete(row.storageKey).catch((error) => {
      console.error("Hidden image file delete failed:", error);
    });
  }
  return true;
}

export type RestoreResult = "restored" | "notFound" | "noFile";

/** Makes a hidden image visible again, back in object storage when configured. */
export async function restoreCharacterImage(
  imageId: string,
): Promise<RestoreResult> {
  const row = await prisma.characterImage.findUnique({
    where: { id: imageId },
    select: {
      characterId: true,
      kind: true,
      contentType: true,
      data: true,
      url: true,
    },
  });
  if (!row) return "notFound";
  if (!row.data && !row.url) return "noFile";

  const store = getCharacterImageStore();
  if (store && row.data) {
    const stored = await store.put({
      characterId: row.characterId,
      kind: row.kind,
      data: Buffer.from(row.data),
      contentType: row.contentType,
    });
    await prisma.characterImage.update({
      where: { id: imageId },
      data: {
        status: "visible",
        moderatedAt: new Date(),
        url: stored.url,
        storageKey: stored.key,
        data: null,
      },
    });
    return "restored";
  }

  // No store (local dev): the bytes are served from Postgres.
  await prisma.characterImage.update({
    where: { id: imageId },
    data: { status: "visible", moderatedAt: new Date() },
  });
  return "restored";
}

/** Deletes an image row and its file. The owner can upload a new one afterwards. */
export async function deleteCharacterImage(imageId: string): Promise<boolean> {
  const row = await prisma.characterImage.findUnique({
    where: { id: imageId },
    select: { storageKey: true },
  });
  if (!row) return false;
  await prisma.characterImage.deleteMany({ where: { id: imageId } });
  const store = getCharacterImageStore();
  if (store && row.storageKey) {
    await store.delete(row.storageKey).catch((error) => {
      console.error("Character image file delete failed:", error);
    });
  }
  return true;
}

/** Images with reports or hidden, newest activity first, for moderators. */
export async function listModerationQueue(limit = 100) {
  const rows = await prisma.characterImage.findMany({
    where: { OR: [{ status: "hidden" }, { reports: { some: {} } }] },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      kind: true,
      status: true,
      url: true,
      moderatedAt: true,
      updatedAt: true,
      character: { select: { name: true } },
      _count: { select: { reports: true } },
      reports: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { reason: true, createdAt: true },
      },
    },
  });
  return rows.map(({ _count, character, ...row }) => ({
    ...row,
    characterName: character.name,
    reportCount: _count.reports,
    // Moderators preview through the admin route, which also serves hidden files.
    previewUrl: `/api/admin/character-images/${row.id}`,
  }));
}
