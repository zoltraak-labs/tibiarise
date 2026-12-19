/**
 * Social networks a verified owner can show on a character profile. Only the
 * username is stored; the site builds the link, so nobody can point a profile
 * at an arbitrary URL.
 */
export const SOCIAL_NETWORKS = [
  "twitch",
  "kick",
  "youtube",
  "instagram",
  "tiktok",
  "x",
] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

/** Username per network, without "@" and without the site address. */
export type SocialLinks = Partial<Record<SocialNetwork, string>>;

const RULES: Record<
  SocialNetwork,
  { pattern: RegExp; url: (handle: string) => string; hosts: string[] }
> = {
  twitch: {
    pattern: /^[A-Za-z0-9_]{4,25}$/,
    url: (h) => `https://twitch.tv/${h}`,
    hosts: ["twitch.tv", "www.twitch.tv"],
  },
  kick: {
    pattern: /^[A-Za-z0-9_-]{3,25}$/,
    url: (h) => `https://kick.com/${h}`,
    hosts: ["kick.com", "www.kick.com"],
  },
  youtube: {
    pattern: /^[A-Za-z0-9._-]{3,30}$/,
    url: (h) => `https://youtube.com/@${h}`,
    hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"],
  },
  instagram: {
    pattern: /^[A-Za-z0-9._]{1,30}$/,
    url: (h) => `https://instagram.com/${h}`,
    hosts: ["instagram.com", "www.instagram.com"],
  },
  tiktok: {
    pattern: /^[A-Za-z0-9._]{2,24}$/,
    url: (h) => `https://tiktok.com/@${h}`,
    hosts: ["tiktok.com", "www.tiktok.com"],
  },
  x: {
    pattern: /^[A-Za-z0-9_]{1,15}$/,
    url: (h) => `https://x.com/${h}`,
    hosts: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  },
};

/**
 * Cleans what a person typed into a username: trims, drops a leading "@" and
 * the site address when a full link was pasted. Returns null when the result
 * is not a valid username for the network; an empty input is an empty string
 * (the field was left blank).
 */
export function normalizeHandle(
  network: SocialNetwork,
  input: string,
): string | null {
  let value = input.trim();
  if (value === "") return "";
  if (/^https?:\/\//i.test(value) || value.includes("/")) {
    try {
      const url = new URL(
        /^https?:\/\//i.test(value) ? value : `https://${value}`,
      );
      if (!RULES[network].hosts.includes(url.hostname.toLowerCase())) {
        return null;
      }
      value = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } catch {
      return null;
    }
  }
  value = value.replace(/^@/, "");
  return RULES[network].pattern.test(value) ? value : null;
}

/** Link to the profile on the network; the handle must already be valid. */
export function socialUrl(network: SocialNetwork, handle: string): string {
  return RULES[network].url(handle);
}

/** Keeps only known networks with a valid username. Unknown input becomes {}. */
export function sanitizeSocialLinks(value: unknown): SocialLinks {
  if (!value || typeof value !== "object") return {};
  const out: SocialLinks = {};
  for (const network of SOCIAL_NETWORKS) {
    const raw = (value as Record<string, unknown>)[network];
    if (typeof raw !== "string") continue;
    const handle = normalizeHandle(network, raw);
    if (handle) out[network] = handle;
  }
  return out;
}
