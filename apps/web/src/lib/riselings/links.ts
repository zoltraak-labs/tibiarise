/** The evolution card (OG image) for the signed-in owner's main character. */
export function evolutionCardUrl(character: string, locale: string): string {
  return `/api/og/evolution?${new URLSearchParams({ character, locale })}`;
}
