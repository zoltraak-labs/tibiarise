import type { FeedEvent } from "@tibiarise/shared";
import { prisma } from "@/lib/db";

/** How far back the feed and the recent-activity block look. */
export const FEED_DAYS = 14;

interface LevelRow {
  characterId: string;
  dateKey: string;
  level: number;
  xpGained: bigint;
}
interface RecordRow {
  characterId: string;
  dateKey: string;
  xpGained: bigint;
  best: bigint;
}

/** YYYY-MM-DD, `days` before today (UTC; server-save keys are Berlin dates, a day of slack is fine). */
export function sinceKey(days: number, now = new Date()): string {
  const d = new Date(now.getTime() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Level ups, personal records and unlocked achievements of these characters
 * since `since` (a server-save key), newest first. Derived on read from
 * DailyExperience and CharacterAchievement, so there is no events table to
 * keep in step: the feed is capped at two weeks and at the characters one
 * account follows, which the indexes (characterId, date) and
 * (characterId, dateKey) serve.
 *
 * - level: the level of a server save is above the one before it.
 * - record: the save's XP beats every earlier single-cycle save, once the
 *   character has at least 7 of them (fewer is just "getting started").
 * - achievement: CharacterAchievement.unlockedAt, the first time the badge
 *   left "none"; later tier ups are not events.
 */
export async function getEvents(
  ids: string[],
  since: string,
  nameById: Map<string, string>,
): Promise<FeedEvent[]> {
  if (ids.length === 0) return [];
  const sinceDate = new Date(`${since}T00:00:00Z`);
  const lookBack = sinceKey(FEED_DAYS + 10);
  const [levels, records, unlocked] = await Promise.all([
    prisma.$queryRaw<LevelRow[]>`
      SELECT t."characterId", t."dateKey", t.level, t."xpGained" FROM (
        SELECT d."characterId", d."dateKey", d.level, d."xpGained",
               lag(d.level) OVER (PARTITION BY d."characterId" ORDER BY d."dateKey") AS prev
        FROM "DailyExperience" d
        WHERE d."characterId" = ANY(${ids}) AND d."dateKey" IS NOT NULL
          AND d."dateKey" >= ${lookBack}
      ) t
      WHERE t."dateKey" >= ${since} AND t.prev IS NOT NULL AND t.level > t.prev`,
    prisma.$queryRaw<RecordRow[]>`
      SELECT t."characterId", t."dateKey", t."xpGained", t.best FROM (
        SELECT d."characterId", d."dateKey", d."xpGained", d."spanDays",
               max(d."xpGained") FILTER (WHERE d."spanDays" = 1) OVER w AS best,
               count(*) FILTER (WHERE d."spanDays" = 1 AND d."xpGained" > 0) OVER w AS seen
        FROM "DailyExperience" d
        WHERE d."characterId" = ANY(${ids}) AND d."dateKey" IS NOT NULL
        WINDOW w AS (PARTITION BY d."characterId" ORDER BY d."dateKey"
                     ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)
      ) t
      WHERE t."dateKey" >= ${since} AND t."spanDays" = 1
        AND t.seen >= 7 AND t.best > 0 AND t."xpGained" > t.best`,
    prisma.characterAchievement.findMany({
      where: {
        characterId: { in: ids },
        tier: { not: "none" },
        unlockedAt: { gte: sinceDate },
        // Private profit never leaves the owner's page.
        badgeId: { not: "cacador_de_ouro" },
      },
      select: {
        characterId: true,
        badgeId: true,
        tier: true,
        unlockedAt: true,
      },
    }),
  ]);

  const events: FeedEvent[] = [];
  for (const row of levels) {
    const name = nameById.get(row.characterId);
    if (!name) continue;
    events.push({
      type: "level",
      characterName: name,
      dateKey: row.dateKey,
      value: String(row.level),
      xpGained: Number(row.xpGained),
    });
  }
  for (const row of records) {
    const name = nameById.get(row.characterId);
    if (!name) continue;
    events.push({
      type: "record",
      characterName: name,
      dateKey: row.dateKey,
      value: String(Number(row.xpGained)),
      xpGained: Number(row.xpGained),
      previousBest: Number(row.best),
    });
  }
  for (const row of unlocked) {
    const name = nameById.get(row.characterId);
    if (!name || !row.unlockedAt) continue;
    events.push({
      type: "achievement",
      characterName: name,
      dateKey: row.unlockedAt.toISOString().slice(0, 10),
      value: row.badgeId,
      tier: row.tier,
    });
  }
  return events;
}
