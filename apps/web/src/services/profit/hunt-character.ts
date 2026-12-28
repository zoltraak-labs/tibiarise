import {
  addDays,
  daysBetween,
  lastServerSaveDay,
  playedDay,
} from "@tibiarise/shared";
import type { prisma } from "@/lib/db";
import type { LiveCharacterLookup } from "@/services/character/live-character-lookup";

/** How far from the hunt a known level may be and still count as its level. */
const MAX_DAYS = 2;

export type HuntCharacter = {
  characterLevel: number | null;
  characterVocation: string | null;
};

type Dependencies = {
  db: Pick<typeof prisma, "dailyExperience">;
  lookup: (name: string) => Promise<LiveCharacterLookup>;
  now?: Date;
};

/**
 * Level and vocation of a character around the day of a hunt.
 *
 * `Character.level` can't be used: characters outside the highscores keep the
 * level they had when they were verified. The level comes from the highscores
 * snapshot nearest to the hunt. Without one, a recent hunt asks TibiaData and
 * an old one stays without a level, because today's level would be wrong.
 * The live answer also brings the vocation, which stops being refreshed
 * outside the highscores too.
 *
 * Days are the days players hunted, never UTC dates: a snapshot's key is the
 * server save that closed the cycle, one day after `playedDay`.
 *
 * Never throws: a hunt is saved even when its level can't be found.
 */
export async function findHuntCharacter(
  character: { id: string; name: string; vocation: string | null },
  huntDate: Date,
  { db, lookup, now = new Date() }: Dependencies,
): Promise<HuntCharacter> {
  const characterVocation = character.vocation;
  const day = huntDate.toISOString().slice(0, 10);
  const today = lastServerSaveDay(now);
  try {
    const snapshots = await db.dailyExperience.findMany({
      where: {
        characterId: character.id,
        // The key of a hunted day is the day after it.
        dateKey: {
          gte: addDays(day, 1 - MAX_DAYS),
          lte: addDays(day, 1 + MAX_DAYS),
        },
      },
      orderBy: { dateKey: "asc" },
      select: { dateKey: true, level: true },
    });
    let nearest: { level: number; days: number } | null = null;
    for (const { dateKey, level } of snapshots) {
      if (!dateKey) continue;
      const days = Math.abs(daysBetween(day, playedDay(dateKey)));
      if (!nearest || days < nearest.days) nearest = { level, days };
    }
    if (nearest) return { characterLevel: nearest.level, characterVocation };

    if (Math.abs(daysBetween(day, today)) <= MAX_DAYS) {
      const live = await lookup(character.name);
      if (live.status === "found") {
        return {
          characterLevel: live.level,
          characterVocation: live.vocation ?? characterVocation,
        };
      }
    }
  } catch (error) {
    console.error("Could not find the character's level for a hunt:", error);
  }
  return { characterLevel: null, characterVocation };
}
