import { Prisma } from "@tibiarise/database";

// Both merge jobs execute these statements inside their existing transaction.
// The composite FK moves outgoing slots with their parent. Incoming slots
// need a separate redirect, dropping self references and duplicate neighbours.
export function mergeWeeklyRange(survivor: string, absorbed: string[]) {
  const ids = [survivor, ...absorbed];
  return [
    Prisma.sql`
      DELETE FROM "WeeklyCharacterRange" r USING (
        SELECT "characterId", "weekStart", row_number() OVER (
          PARTITION BY "weekStart"
          ORDER BY ("characterId"=${survivor}) DESC, "asOfKey" DESC, "characterId"
        ) AS rn
        FROM "WeeklyCharacterRange" WHERE "characterId"=ANY(${ids}::text[])
      ) d WHERE d.rn>1 AND r."characterId"=d."characterId" AND r."weekStart"=d."weekStart"`,
    Prisma.sql`
      UPDATE "WeeklyCharacterRange" SET "characterId"=${survivor}
      WHERE "characterId"=ANY(${absorbed}::text[])`,
    Prisma.sql`
      DELETE FROM "WeeklyRangeNeighbour" n USING (
        SELECT "characterId","weekStart",slot,row_number() OVER (
          PARTITION BY "characterId","weekStart"
          ORDER BY abs(slot),slot
        ) AS rn
        FROM "WeeklyRangeNeighbour" WHERE "neighbourId"=ANY(${ids}::text[])
      ) d WHERE (d.rn>1 OR d."characterId"=${survivor})
        AND (n."characterId",n."weekStart",n.slot)=(d."characterId",d."weekStart",d.slot)`,
    Prisma.sql`
      UPDATE "WeeklyRangeNeighbour" SET "neighbourId"=${survivor}
      WHERE "neighbourId"=ANY(${absorbed}::text[])`,
  ];
}
