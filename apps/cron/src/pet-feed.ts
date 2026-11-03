import { prisma } from "@tibiarise/database";
import {
  addDays,
  closedSnapshotDateKey,
  serverSaveAt,
} from "@tibiarise/shared";
import { type Db, loadUserCycles, MAX_CATCH_UP_CYCLES } from "./lib/pet-cycle";
import type { JobResult } from "./lib/runner";

export function isRiselingsEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const value = env.RISELINGS_ENABLED?.trim().toLowerCase();
  if (value === "0" || value === "false") return false;
  return true;
}

type PetDb = Db & Pick<typeof prisma, "pet" | "petFeed">;

export interface PetFeedOptions {
  now?: Date;
  db?: PetDb;
}

function toDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/**
 * Feeds every hatched pet the sparks of the cycles that closed since its last
 * meal, up to a week back. Idempotent: a feed is unique per pet and cycle and
 * is never rewritten, and the pet total is rebuilt from the feeds.
 * A cycle only feeds a pet that hatched before its server save, so launch
 * and a late hatch grant nothing retroactive.
 */
export async function runPetFeed(
  options: PetFeedOptions = {},
): Promise<JobResult> {
  if (!isRiselingsEnabled()) return { success: true, skipped: true };
  const db = options.db ?? prisma;
  const now = options.now ?? new Date();
  const closed = closedSnapshotDateKey(now);

  const pets = await db.pet.findMany({
    where: { hatchedAt: { not: null } },
    select: {
      id: true,
      userId: true,
      hatchedAt: true,
      showDeathMood: true,
      feeds: {
        select: { cycleDate: true },
        orderBy: { cycleDate: "desc" },
        take: 1,
      },
    },
  });

  let fed = 0;
  let created = 0;
  for (const pet of pets) {
    const hatchedAt = pet.hatchedAt as Date;
    const lastFed = pet.feeds[0]?.cycleDate.toISOString().slice(0, 10);
    const floor = addDays(closed, -(MAX_CATCH_UP_CYCLES - 1));
    const cycles: string[] = [];
    for (let day = lastFed ? addDays(lastFed, 1) : floor; day <= closed; ) {
      if (day >= floor && serverSaveAt(day) > hatchedAt) cycles.push(day);
      day = addDays(day, 1);
    }
    if (cycles.length === 0) continue;

    const byUser = await loadUserCycles(
      db,
      [{ id: pet.userId, showDeathMood: pet.showDeathMood }],
      cycles,
    );
    for (const cycle of byUser.get(pet.userId) ?? []) {
      const result = await db.petFeed.createMany({
        data: [
          {
            petId: pet.id,
            cycleDate: toDate(cycle.cycleDate),
            sparks: cycle.result.total,
            breakdown: { ...cycle.result.breakdown },
            characterId: cycle.characterId,
            mood: cycle.mood,
          },
        ],
        skipDuplicates: true,
      });
      created += result.count;
    }
    const total = await db.petFeed.aggregate({
      where: { petId: pet.id },
      _sum: { sparks: true },
    });
    await db.pet.update({
      where: { id: pet.id },
      data: { sparks: total._sum.sparks ?? 0 },
    });
    fed += 1;
  }

  return { success: true, stats: {}, pets: pets.length, fed, created };
}
