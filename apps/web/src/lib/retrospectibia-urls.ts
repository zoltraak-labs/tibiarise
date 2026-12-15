import type { StoryCard } from "@/domains/retrospectibia";

/** Bump when the picture itself changes, so cached ones are left behind. */
const DESIGN = 2;

/**
 * Site-relative links of one character's story: the page and its images. The
 * images are cached for hours by URL, so `version` has to change whenever
 * what they show does.
 */
export function retrospectibiaUrls(
  name: string,
  locale: string,
  version: string,
) {
  const slug = encodeURIComponent(name.trim());
  const image = `/api/og/retrospectibia/${slug}.png?locale=${locale}&v=${DESIGN}-${version}`;
  return {
    page: `/${locale}/retrospectibia?name=${slug}`,
    /** 1200×630, for link previews. */
    wide: image,
    /** 1080×1920, for Instagram and WhatsApp stories. */
    story: `${image}&format=story`,
  };
}

/** Cards that can hold numbers only the owner sees. The image never does. */
const PRIVATE_CARDS: StoryCard["id"][] = ["hunts", "profit", "summary"];

/**
 * Short hash of the numbers on screen: the same story reuses the cached
 * image, and a story that changed asks for a new one.
 */
export function storyVersion(cards: StoryCard[]): string {
  const text = JSON.stringify(
    cards.filter((card) => !PRIVATE_CARDS.includes(card.id)),
  );
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** Link previews have no story at hand, so theirs renews once a day. */
export const previewVersion = (now: Date = new Date()) =>
  now.toISOString().slice(0, 10);
