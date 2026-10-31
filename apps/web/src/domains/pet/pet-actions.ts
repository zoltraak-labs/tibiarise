import type { PrismaClient } from "@tibiarise/database";
import {
  BADGE_ORDER,
  type PetSpecies,
  sanitizeAccessories,
} from "@tibiarise/shared";
import {
  isStageKey,
  normalizePetName,
  type PetPreferencesInput,
  parsePreferences,
  parseSpecies,
} from "./pet-input";

export type PetActionsDb = Pick<
  PrismaClient,
  "pet" | "user" | "character" | "characterAchievement"
>;

type Dependencies = {
  db: PetActionsDb;
  /** The session email; null when signed out. */
  getEmail: () => Promise<string | null>;
  now: () => Date;
  enabled: () => boolean;
};

export type PetActionResult =
  | { ok: true; hatched?: boolean }
  | {
      ok: false;
      error:
        | "disabled"
        | "unauthorized"
        | "invalid"
        | "hatched"
        | "none"
        | "failed";
    };

/**
 * Writes behind the pet's buttons. Every one is scoped to the session email.
 * Choosing an egg upserts the User row first, because a new account has none
 * until it verifies a character.
 */
export function createPetActions({ db, getEmail, now, enabled }: Dependencies) {
  async function run(
    work: (email: string) => Promise<PetActionResult>,
  ): Promise<PetActionResult> {
    if (!enabled()) return { ok: false, error: "disabled" };
    const email = await getEmail();
    if (!email) return { ok: false, error: "unauthorized" };
    try {
      return await work(email);
    } catch (error) {
      console.error("Error saving pet:", error);
      return { ok: false, error: "failed" };
    }
  }

  return {
    /**
     * Picks or swaps the egg. An account that already has a verified
     * character hatches at once; swapping is only allowed before hatching.
     */
    choose: (rawSpecies: unknown, rawName?: unknown) =>
      run(async (email) => {
        const species = parseSpecies(rawSpecies);
        if (!species) return { ok: false, error: "invalid" };
        const name = normalizePetName(rawName);
        const user = await db.user.upsert({
          where: { email },
          create: { email },
          update: {},
          select: { id: true },
        });
        const existing = await db.pet.findUnique({
          where: { userId: user.id },
        });
        if (existing?.hatchedAt) return { ok: false, error: "hatched" };
        const verified = await db.character.count({
          where: { userId: user.id, verified: true },
        });
        const hatchedAt = verified > 0 ? now() : null;
        const stamp = hatchedAt ? { hatchedAt, lastStageSeen: "baby" } : {};
        if (existing) {
          await db.pet.update({
            where: { id: existing.id },
            data: { species, name: name ?? existing.name, ...stamp },
          });
        } else {
          await db.pet.create({
            data: { userId: user.id, species, name: name ?? null, ...stamp },
          });
        }
        return { ok: true, hatched: hatchedAt !== null };
      }),

    /** Name, visibility, places, accessories, death mood and motion. */
    update: (raw: unknown) =>
      run(async (email) => {
        const input = parsePreferences(raw);
        const pet = await db.pet.findFirst({ where: { user: { email } } });
        if (!pet) return { ok: false, error: "none" };
        const { accessories, ...rest } = input as PetPreferencesInput;
        const data: Record<string, unknown> = { ...rest };
        if (accessories) {
          const unlocked = await db.characterAchievement.findMany({
            where: {
              tier: { not: "none" },
              badgeId: { in: [...BADGE_ORDER] },
              character: { user: { email }, verified: true },
            },
            select: { badgeId: true },
          });
          data.accessories = sanitizeAccessories(
            accessories,
            unlocked.map((row) => row.badgeId),
          );
        }
        await db.pet.update({ where: { id: pet.id }, data });
        return { ok: true };
      }),

    /** The owner saw the meal of this cycle. */
    markMealSeen: (cycleDate: unknown) =>
      run(async (email) => {
        if (
          typeof cycleDate !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(cycleDate)
        ) {
          return { ok: false, error: "invalid" };
        }
        const pet = await db.pet.findFirst({ where: { user: { email } } });
        if (!pet) return { ok: false, error: "none" };
        const seen = new Date(`${cycleDate}T00:00:00.000Z`);
        if (pet.lastMealSeenCycle && pet.lastMealSeenCycle >= seen) {
          return { ok: true };
        }
        await db.pet.update({
          where: { id: pet.id },
          data: { lastMealSeenCycle: seen },
        });
        return { ok: true };
      }),

    /** The owner saw the evolution into this stage. */
    markStageSeen: (stageKey: unknown) =>
      run(async (email) => {
        if (!isStageKey(stageKey)) return { ok: false, error: "invalid" };
        const pet = await db.pet.findFirst({ where: { user: { email } } });
        if (!pet) return { ok: false, error: "none" };
        await db.pet.update({
          where: { id: pet.id },
          data: { lastStageSeen: stageKey },
        });
        return { ok: true };
      }),

    /** A dashboard visit, for the welcome-back banner. */
    markVisit: () =>
      run(async (email) => {
        const pet = await db.pet.findFirst({ where: { user: { email } } });
        if (!pet) return { ok: false, error: "none" };
        await db.pet.update({
          where: { id: pet.id },
          data: { lastVisitAt: now() },
        });
        return { ok: true };
      }),
  };
}

export type PetActions = ReturnType<typeof createPetActions>;
export type { PetSpecies };
