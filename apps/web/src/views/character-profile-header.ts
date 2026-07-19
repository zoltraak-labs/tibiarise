type CharacterHeaderData = {
  character?: { name?: string } | null;
} | null;

export function getCharacterHeaderTitle(
  data: CharacterHeaderData | undefined,
  fallback: string,
): string {
  return data?.character?.name || fallback;
}
