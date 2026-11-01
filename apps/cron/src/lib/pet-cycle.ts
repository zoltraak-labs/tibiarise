import type { PrismaClient } from "@tibiarise/database";
import {
  addDays,
  type CycleCharacterInput,
  type CycleMood,
  characterCycleInput,
  moodFor,
  type SnapshotRow,
  type SparksForCycleResult,
  serverSaveAt,
  sparksForCycle,
} from "@tibiarise/shared";

export type Db = Pick<
  PrismaClient,
  "character" | "dailyExperience" | "characterEvent"
>;

/** Cycles a run catches up when the cron missed some days. */
export const MAX_CATCH_UP_CYCLES = 7;

export interface UserCycle {
  cycleDate: string;
  result: SparksForCycleResult;
  mood: CycleMood;
  characterId: string | null;
}

interface CharacterRows {
  id: string;
  rows: SnapshotRow[];
}

/** The Companion events that fall inside the cycle `cycleDate` closes. */
export function cycleWindow(cycleDate: string): { from: Date; to: Date } {
  return {
    from: serverSaveAt(addDays(cycleDate, -1)),
    to: serverSaveAt(cycleDate),
  };
}

/**
 * Loads what `sparksForCycle` needs for several users over several cycles.
 * Only verified characters count. Companion events imported from old
 * screenshots (`backfill`) never count.
 */
export async function loadUserCycles(
  db: Db,
  users: Array<{ id: string; showDeathMood: boolean }>,
  cycleDates: string[],
): Promise<Map<string, UserCycle[]>> {
  const out = new Map<string, UserCycle[]>();
  if (users.length === 0 || cycleDates.length === 0) return out;
  const sorted = [...cycleDates].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const characters = await db.character.findMany({
    where: { userId: { in: users.map((user) => user.id) }, verified: true },
    select: { id: true, userId: true },
  });
  const characterIds = characters.map((character) => character.id);
  const [snapshots, events] = await Promise.all([
    db.dailyExperience.findMany({
      where: {
        characterId: { in: characterIds },
        dateKey: { not: null, lte: last },
      },
      select: {
        characterId: true,
        dateKey: true,
        xpGained: true,
        spanDays: true,
        streak: true,
      },
    }),
    db.characterEvent.findMany({
      where: {
        characterId: { in: characterIds },
        backfill: false,
        type: {
          in: ["LEVEL_UP", "BOSS_DEFEATED", "DEATH_PVE", "DEATH_PVP"],
        },
        occurredAt: {
          gte: cycleWindow(first).from,
          lt: cycleWindow(last).to,
        },
      },
      select: { characterId: true, type: true, occurredAt: true },
    }),
  ]);

  const rowsBy = new Map<string, SnapshotRow[]>();
  for (const row of snapshots) {
    if (!row.dateKey) continue;
    const list = rowsBy.get(row.characterId) ?? [];
    list.push({
      dateKey: row.dateKey,
      xpGained: Number(row.xpGained),
      spanDays: row.spanDays,
      streak: row.streak,
    });
    rowsBy.set(row.characterId, list);
  }
  const ownedBy = new Map<string, CharacterRows[]>();
  for (const character of characters) {
    if (!character.userId) continue;
    const list = ownedBy.get(character.userId) ?? [];
    list.push({ id: character.id, rows: rowsBy.get(character.id) ?? [] });
    ownedBy.set(character.userId, list);
  }

  for (const user of users) {
    const owned = ownedBy.get(user.id) ?? [];
    const cycles: UserCycle[] = [];
    for (const cycleDate of sorted) {
      const { from, to } = cycleWindow(cycleDate);
      const inputs: CycleCharacterInput[] = owned.map((character) =>
        characterCycleInput(character.rows, cycleDate),
      );
      const mine = events.filter(
        (event) =>
          owned.some((character) => character.id === event.characterId) &&
          event.occurredAt >= from &&
          event.occurredAt < to,
      );
      const levelUps = mine.filter((event) => event.type === "LEVEL_UP").length;
      const bosses = mine.filter(
        (event) => event.type === "BOSS_DEFEATED",
      ).length;
      const died = mine.some((event) => event.type.startsWith("DEATH_"));
      const result = sparksForCycle({
        characters: inputs,
        companion: { levelUps, bosses },
      });
      const best =
        result.characterIndex === null ? null : inputs[result.characterIndex];
      const mood = moodFor({
        gain: best?.gain ?? 0,
        ratio: result.ratio,
        bossDefeated: bosses > 0,
        streak: best?.streak ?? 0,
        died,
        showDeathMood: user.showDeathMood,
      });
      cycles.push({
        cycleDate,
        result,
        mood,
        characterId:
          result.characterIndex === null
            ? null
            : owned[result.characterIndex].id,
      });
    }
    out.set(user.id, cycles);
  }
  return out;
}
