import {
  TIMELINE_FILTERS,
  TIMELINE_PAGE_SIZE,
  type TimelineFilter,
  type TimelinePage,
} from "@/domains/companion/timeline";
import { findCharacterIdByName } from "@/lib/character-name";
import { prisma } from "@/lib/db";

type TimelineDb = Pick<
  typeof prisma,
  "character" | "characterEvent" | "$queryRaw"
>;

/**
 * A character's public companion timeline, newest first. Types the owner
 * hid never leave the server. Null when the character does not exist.
 */
export async function getCharacterTimeline(
  name: string,
  options: { filter?: TimelineFilter; cursor?: string | null } = {},
  db: TimelineDb = prisma,
): Promise<TimelinePage | null> {
  const characterId = await findCharacterIdByName(db, name);
  const character = characterId
    ? await db.character.findUnique({
        where: { id: characterId },
        select: { id: true, timelineHiddenTypes: true },
      })
    : null;
  if (!character) return null;

  const hidden = new Set(character.timelineHiddenTypes);
  const wanted = TIMELINE_FILTERS[options.filter ?? "all"];
  const cursor = options.cursor ? new Date(options.cursor) : null;

  const rows = await db.characterEvent.findMany({
    where: {
      characterId: character.id,
      type: wanted
        ? { in: wanted.filter((type) => !hidden.has(type)) }
        : { notIn: [...hidden] },
      ...(cursor && !Number.isNaN(cursor.getTime())
        ? { occurredAt: { lt: cursor } }
        : {}),
    },
    select: { id: true, type: true, name: true, occurredAt: true },
    orderBy: { occurredAt: "desc" },
    take: TIMELINE_PAGE_SIZE + 1,
  });

  const page = rows.slice(0, TIMELINE_PAGE_SIZE);
  return {
    events: page.map((row) => ({
      ...row,
      occurredAt: row.occurredAt.toISOString(),
    })),
    nextCursor:
      rows.length > TIMELINE_PAGE_SIZE
        ? page[page.length - 1].occurredAt.toISOString()
        : null,
  };
}
