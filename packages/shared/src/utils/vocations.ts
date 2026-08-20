export const vocationInitials = (name: string) => {
  const splittedName = name.split(" ");
  return splittedName[0][0] + splittedName[1][0];
};

/**
 * The five (six, since Monk) Tibia vocation lines, each with its base and
 * promoted name.
 *
 * Ranking a character against "other paladins on Ignibra" has to count Paladins
 * and Royal Paladins together — a promotion is the same vocation line, and
 * players read the ladder that way.
 */
export const VOCATION_FAMILIES = {
  knight: ["Knight", "Elite Knight"],
  paladin: ["Paladin", "Royal Paladin"],
  sorcerer: ["Sorcerer", "Master Sorcerer"],
  druid: ["Druid", "Elder Druid"],
  monk: ["Monk", "Exalted Monk"],
} as const;

export type VocationFamily = keyof typeof VOCATION_FAMILIES;

/**
 * The vocation line a vocation string belongs to, or null for "None" and for
 * anything unrecognised. Null means "do not rank", not "rank as knight".
 */
export function vocationFamily(
  vocation?: string | null,
): VocationFamily | null {
  const normalized = (vocation ?? "").trim().toLowerCase();
  if (!normalized || normalized === "none") return null;

  for (const family of Object.keys(VOCATION_FAMILIES) as VocationFamily[]) {
    if (normalized.endsWith(family)) return family;
  }
  return null;
}

/** Every vocation string that ranks inside the same line, for a query filter. */
export function vocationFamilyMembers(
  vocation?: string | null,
): readonly string[] {
  const family = vocationFamily(vocation);
  return family ? VOCATION_FAMILIES[family] : [];
}
