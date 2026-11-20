/** Prisma codes for a write that found no character: FK on create, missing row on update. */
const MISSING_CHARACTER_CODES = new Set(["P2003", "P2025"]);

export function isMissingCharacterError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    MISSING_CHARACTER_CODES.has((error as { code?: unknown }).code as string)
  );
}

/**
 * Waits for all writes of one character. The renames merge can delete a
 * character after a batch read it, and its writes then fail. Returns false in
 * that case so the caller skips the character; any other error still throws.
 */
export async function settleCharacterWrites(
  writes: Promise<unknown>[],
): Promise<boolean> {
  const results = await Promise.allSettled(writes);
  let missing = false;
  for (const result of results) {
    if (result.status === "fulfilled") continue;
    if (!isMissingCharacterError(result.reason)) throw result.reason;
    missing = true;
  }
  return !missing;
}
