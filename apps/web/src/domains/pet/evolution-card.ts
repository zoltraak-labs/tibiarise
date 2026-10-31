import type { PrismaClient } from "@tibiarise/database";
import {
  ADULT_LEVEL,
  AURA_LEVEL,
  levelProgress,
  type PetSpecies,
  type PetStage,
  stageFor,
  YOUNG_LEVEL,
} from "@tibiarise/shared";

export interface EvolutionCardData {
  character: string;
  vocation: string | null;
  world: string;
  species: PetSpecies;
  name: string | null;
  level: number;
  stage: PetStage;
  aura: boolean;
  sparks: number;
  daysSinceEgg: number;
  hatchedAt: Date;
  /** The next stage and the level it starts at, null when complete. */
  next: { stage: PetStage | "aura"; level: number } | null;
}

type Db = Pick<PrismaClient, "pet" | "character" | "characterAchievement">;

export function nextStageOf(
  level: number,
  aura: boolean,
): EvolutionCardData["next"] {
  if (level < YOUNG_LEVEL) return { stage: "young", level: YOUNG_LEVEL };
  if (level < ADULT_LEVEL) return { stage: "adult", level: ADULT_LEVEL };
  if (!aura) return { stage: "aura", level: AURA_LEVEL };
  return null;
}

/**
 * Data of the evolution card of a character's pet. Only the owner's main
 * character has one, and only if the pet may show on RiseCards.
 */
export async function getEvolutionCard(
  db: Db,
  characterName: string,
  now: Date = new Date(),
): Promise<EvolutionCardData | null> {
  const character = await db.character.findFirst({
    where: { name: characterName, verified: true, userId: { not: null } },
    select: {
      id: true,
      name: true,
      vocation: true,
      world: true,
      userId: true,
    },
  });
  if (!character?.userId) return null;
  const main = await db.character.findFirst({
    where: { userId: character.userId, verified: true },
    orderBy: { experience: "desc" },
    select: { id: true },
  });
  if (main?.id !== character.id) return null;
  const pet = await db.pet.findFirst({
    where: {
      userId: character.userId,
      hidden: false,
      showOnRiseCard: true,
      hatchedAt: { not: null },
    },
  });
  if (!pet?.hatchedAt) return null;
  const legendary = await db.characterAchievement.count({
    where: { tier: "lendario", character: { userId: character.userId } },
  });
  const { level } = levelProgress(pet.sparks);
  const { stage, aura } = stageFor(level, legendary > 0, true);
  return {
    character: character.name,
    vocation: character.vocation,
    world: character.world,
    species: pet.species,
    name: pet.name,
    level,
    stage,
    aura,
    sparks: pet.sparks,
    daysSinceEgg: Math.max(
      0,
      Math.floor((now.getTime() - pet.hatchedAt.getTime()) / 86_400_000),
    ),
    hatchedAt: pet.hatchedAt,
    next: nextStageOf(level, aura),
  };
}
