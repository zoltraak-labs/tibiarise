/**
 * Person properties sent to PostHog with identify. Only coarse product facts:
 * no email, no character names, no tokens. Pure, so it is tested without a
 * database.
 */

export type AnalyticsTraitsInput = {
  verifiedCharacters: {
    world: string;
    vocation: string | null;
    level: number;
  }[];
  pairedCompanions: number;
  overlays: number;
  activeParties: number;
};

export type AnalyticsTraits = {
  verified_characters: number;
  main_world: string | null;
  main_vocation: string | null;
  main_level_bucket: string | null;
  has_companion: boolean;
  overlay_count: number;
  party_count: number;
};

/** "0-499", "500-999", ... "2000+": coarse enough to group players. */
export function levelBucket(level: number): string {
  if (level >= 2000) return "2000+";
  const floor = Math.floor(Math.max(level, 0) / 500) * 500;
  return `${floor}-${floor + 499}`;
}

export function buildAnalyticsTraits(
  input: AnalyticsTraitsInput,
): AnalyticsTraits {
  const main = [...input.verifiedCharacters].sort(
    (a, b) => b.level - a.level,
  )[0];
  return {
    verified_characters: input.verifiedCharacters.length,
    main_world: main?.world ?? null,
    main_vocation: main?.vocation ?? null,
    main_level_bucket: main ? levelBucket(main.level) : null,
    has_companion: input.pairedCompanions > 0,
    overlay_count: input.overlays,
    party_count: input.activeParties,
  };
}

/**
 * The PostHog id for a signed-in person: an HMAC of the email, so it is the
 * same on every device and before the User row exists, and the email cannot
 * be read back from it.
 */
export async function analyticsId(email: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(email.trim().toLowerCase()),
  );
  return `u_${Buffer.from(signature).toString("base64url").slice(0, 32)}`;
}
