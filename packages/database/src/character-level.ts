import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";

export type LevelTarget = {
  id: string;
  name: string;
  world: string;
  userId: string;
  verifiedAt: Date | null;
};

// A missing character only means something once this world has data.
export function outsideHighscore(key: string) {
  return Prisma.sql`
    c.verified
    AND c."userId" IS NOT NULL
    AND EXISTS (
      SELECT FROM "DailyExperience"
      WHERE world = c.world AND "dateKey" = ${key}
    )
    AND NOT EXISTS (
      SELECT FROM "DailyExperience"
      WHERE "characterId" = c.id AND "dateKey" = ${key}
    )`;
}

export async function recordLevel(
  prisma: PrismaClient,
  target: LevelTarget,
  current: { name: string; world: string; level: number },
  key: string,
  observedAt: Date,
  source: "cron" | "visit",
) {
  if (
    !Number.isSafeInteger(current.level) ||
    current.level <= 0 ||
    current.level > 2147483647 ||
    current.name?.toLowerCase() !== target.name.toLowerCase() ||
    current.world !== target.world
  )
    return;

  // Recheck identity and coverage after HTTP. Cron only fills gaps. A later
  // visit may replace an observation, including with a lower level.
  const conflict =
    source === "cron"
      ? Prisma.sql`DO NOTHING`
      : Prisma.sql`
          DO UPDATE SET
            level = excluded.level,
            "observedAt" = excluded."observedAt"
          WHERE "DailyCharacterLevel"."observedAt" < excluded."observedAt"`;
  await prisma.$executeRaw`
    INSERT INTO "DailyCharacterLevel" (id, "characterId", "dateKey", level, "observedAt")
    SELECT ${randomUUID()}, c.id, ${key}, ${current.level}, ${observedAt}
    FROM "Character" c
    WHERE c.id = ${target.id}
      AND c.name = ${target.name}
      AND c.world = ${target.world}
      AND c."userId" = ${target.userId}
      AND c."verifiedAt" IS NOT DISTINCT FROM ${target.verifiedAt}::timestamp
      AND ${outsideHighscore(key)}
    ON CONFLICT ("characterId", "dateKey") ${conflict}`;
}
