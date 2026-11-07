import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";

/**
 * Cache tag of one character's profile. Name based (lower case) because the
 * name is what the cache sees: the id is only known after the lookup the
 * cache wraps. A profile requested under an old name or another casing is
 * cached under that tag, so `revalidateCharacters*` expires the current name
 * and every former one.
 */
export function characterTag(name: string): string {
  return `character:${name.trim().toLowerCase()}`;
}

/** Expires the cached profiles of these names, and only those. */
export function revalidateCharacterNames(names: Iterable<string>): void {
  for (const tag of new Set([...names].map(characterTag))) {
    revalidateTag(tag, { expire: 0 });
  }
}

/** Expires the cached profile of each character, under its current and former names. */
export async function revalidateCharacters(
  characterIds: string[],
): Promise<void> {
  if (characterIds.length === 0) return;
  const rows = await prisma.character.findMany({
    where: { id: { in: characterIds } },
    select: { name: true, formerNames: true },
  });
  revalidateCharacterNames(
    rows.flatMap((row) => [row.name, ...row.formerNames]),
  );
}
