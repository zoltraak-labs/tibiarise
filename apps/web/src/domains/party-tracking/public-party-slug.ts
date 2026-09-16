const DIACRITICS = /[\u0300-\u036f]/g;

export function slugifyPartyName(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(DIACRITICS, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

/**
 * A party slug is its public URL, so it is allocated when the party is first
 * published rather than when it is created: names are not unique, and minting
 * a slug up front both crashed on duplicates and let private parties squat the
 * readable names they never used.
 *
 * `findSlugsStartingWith` is injected so the allocation rule stays testable
 * without a database.
 */
export async function allocatePublicPartySlug(
  findSlugsStartingWith: (base: string) => Promise<string[]>,
  partyName: string,
  fallback: string,
): Promise<string> {
  const base = slugifyPartyName(partyName) || fallback;
  const taken = new Set(await findSlugsStartingWith(base));

  if (!taken.has(base)) return base;

  // There are more candidates here than slugs sharing the base, so one of them
  // is always free.
  for (let suffix = 2; suffix <= taken.size + 2; suffix++) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }

  return `${base}-${fallback}`;
}
