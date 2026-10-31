/** The evolution card (OG image) of the owner's main character. */
export function evolutionCardUrl(character: string, locale: string): string {
  return `/api/og/evolution/${encodeURIComponent(character)}?locale=${encodeURIComponent(locale)}`;
}
