/**
 * Case-insensitive character lookup by name.
 *
 * Highscores and TibiaData can spell a name with different casing than the one
 * stored (rows created from what a user typed, case-only renames). An exact
 * match then misses, the cron creates a second row and the history splits. The
 * unique index on `lower("name")` guarantees at most one row per name, and the
 * join below uses it.
 */

export type NameLookupDb = {
  $queryRaw: <T>(
    query: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<T>;
};

const LOOKUP_CHUNK = 1000;

/**
 * Maps each given name that has a stored character, spelled as given, to that
 * character's id. Names without a character are absent.
 */
export async function matchCharacterIdsByName(
  db: NameLookupDb,
  names: string[],
): Promise<Map<string, string>> {
  const matches = new Map<string, string>();
  const unique = [...new Set(names)];
  for (let start = 0; start < unique.length; start += LOOKUP_CHUNK) {
    const chunk = unique.slice(start, start + LOOKUP_CHUNK);
    const rows = await db.$queryRaw<{ name: string; id: string }[]>`
      SELECT n.name, c.id
      FROM unnest(${chunk}::text[]) AS n(name)
      JOIN "Character" c ON lower(c.name) = lower(n.name)
    `;
    // Postgres does not guarantee join order. Walk the names as asked so the
    // Map stays stable for callers that iterate it.
    const idByName = new Map(rows.map((row) => [row.name, row.id]));
    for (const name of chunk) {
      const id = idByName.get(name);
      if (id !== undefined) matches.set(name, id);
    }
  }
  return matches;
}

/** Looks the rows up by id and keys them by the name each was matched with. */
export async function loadByName<T extends { id: string }>(
  db: NameLookupDb,
  names: string[],
  loadByIds: (ids: string[]) => Promise<T[]>,
): Promise<Map<string, T>> {
  const ids = await matchCharacterIdsByName(db, names);
  if (ids.size === 0) return new Map();
  const rows = await loadByIds([...new Set(ids.values())]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const result = new Map<string, T>();
  for (const [name, id] of ids) {
    const row = byId.get(id);
    if (row) result.set(name, row);
  }
  return result;
}
