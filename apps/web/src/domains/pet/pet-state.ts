import type { PrismaClient } from "@tibiarise/database";
import {
  type AccessoryMaterial,
  accessoryForBadge,
  accessoryMaterial,
  type BadgeId,
  type BadgeTier,
  closedSnapshotDateKey,
  crackLevel,
  levelProgress,
  type PetMood,
  type PetSpecies,
  type PetStage,
  type SparksBreakdown,
  serverSaveAt,
  shouldWelcomeBack,
  stageFor,
} from "@tibiarise/shared";
import { hasUnseenEvolution, type PetStageKey, stageKeyOf } from "./pet-input";

export type PetStateDb = Pick<
  PrismaClient,
  "pet" | "character" | "verifyCharacter" | "characterAchievement" | "petFeed"
>;

export interface PetAccessory {
  badgeId: BadgeId;
  item: string;
  tier: BadgeTier;
  material: AccessoryMaterial | null;
  visible: boolean;
}

export interface PetCycleSummary {
  /** Date of the server save that closes the cycle, YYYY-MM-DD. */
  cycleDate: string;
  sparks: number;
  mood: PetMood;
}

/** What the UI reads about a pet. */
export interface PetState {
  species: PetSpecies;
  name: string | null;
  hatched: boolean;
  hidden: boolean;
  level: number;
  sparks: number;
  /** Sparks inside the current level and the level's size. */
  into: number;
  span: number;
  progress: number;
  stage: PetStage;
  stageKey: PetStageKey | null;
  aura: boolean;
  /** Mood of the latest closed cycle. */
  mood: PetMood;
  /** Egg cracks: 1 while a verification is pending. */
  crack: 0 | 1 | 2 | 3;
  lastFeed: {
    cycleDate: string;
    sparks: number;
    breakdown: SparksBreakdown;
    mood: PetMood;
  } | null;
  recent: PetCycleSummary[];
  /** Cycles the pet has eaten in, and those with at least one spark. */
  fedDays: number;
  activeDays: number;
  accessories: PetAccessory[];
  /** Species that matches the main character's vocation, if any. */
  mainVocation: string | null;
  showMeal: boolean;
  showEvolution: boolean;
  showWelcomeBack: boolean;
  settings: {
    showOnProfile: boolean;
    showOnRiseCard: boolean;
    showOnOverlay: boolean;
    showInParty: boolean;
    showDeathMood: boolean;
    weeklyRecap: boolean;
    motion: "system" | "always" | "static";
  };
}

const MOODS = new Set<string>([
  "comendo",
  "trofeu",
  "radiante",
  "chamas",
  "curativo",
  "normal",
  "cochilando",
]);

function asMood(value: string): PetMood {
  return (MOODS.has(value) ? value : "normal") as PetMood;
}

function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function readBreakdown(value: unknown): SparksBreakdown {
  const raw = (typeof value === "object" && value ? value : {}) as Record<
    string,
    unknown
  >;
  const n = (key: string) => (typeof raw[key] === "number" ? raw[key] : 0);
  return {
    presence: n("presence") as number,
    performance: n("performance") as number,
    companion: n("companion") as number,
    streak: n("streak") as number,
  };
}

/**
 * The single read behind the dashboard, the Pet page and the Companion.
 * Returns null when the account has no pet. Precedence of the banners:
 * evolution, then the meal, then welcome back.
 */
export async function getPetState(
  db: PetStateDb,
  email: string,
  now: Date = new Date(),
): Promise<PetState | null> {
  const pet = await db.pet.findFirst({
    where: { user: { email } },
    include: { feeds: { orderBy: { cycleDate: "desc" }, take: 30 } },
  });
  if (!pet) return null;

  const [fedDays, activeDays] = await Promise.all([
    db.petFeed.count({ where: { petId: pet.id } }),
    db.petFeed.count({ where: { petId: pet.id, sparks: { gt: 0 } } }),
  ]);
  const [characters, pending] = await Promise.all([
    db.character.findMany({
      where: { user: { email }, verified: true },
      orderBy: { experience: "desc" },
      select: { id: true, vocation: true },
    }),
    db.verifyCharacter.count({
      where: { userId: email, expiresAt: { gt: now } },
    }),
  ]);
  const achievements = characters.length
    ? await db.characterAchievement.findMany({
        where: {
          characterId: { in: characters.map((c) => c.id) },
          tier: { not: "none" },
        },
        select: { badgeId: true, tier: true },
      })
    : [];

  const hatched = pet.hatchedAt !== null;
  const progress = levelProgress(pet.sparks);
  const hasLegendary = achievements.some((a) => a.tier === "lendario");
  const { stage, aura } = stageFor(progress.level, hasLegendary, hatched);
  const stageKey = hatched ? stageKeyOf(stage, aura) : null;

  const feeds = pet.feeds;
  const latest = feeds[0] ?? null;
  const lastMeal = pet.lastMealSeenCycle ? day(pet.lastMealSeenCycle) : null;
  const evolution = hasUnseenEvolution(stageKey, pet.lastStageSeen);
  const meal =
    hatched &&
    latest !== null &&
    (lastMeal === null || day(latest.cycleDate) > lastMeal);
  const sinceVisit = pet.lastVisitAt
    ? feeds
        .filter(
          (feed) =>
            serverSaveAt(day(feed.cycleDate)) > (pet.lastVisitAt as Date),
        )
        .map((feed) => ({
          cycleDate: day(feed.cycleDate),
          sparks: feed.sparks,
        }))
    : [];
  const welcomeBack = hatched && shouldWelcomeBack(sinceVisit);

  const showEvolution = evolution;
  const showMeal = !showEvolution && meal;
  const showWelcomeBack = !showEvolution && !showMeal && welcomeBack;

  const best: Map<string, BadgeTier> = new Map();
  for (const a of achievements) {
    const prev = best.get(a.badgeId);
    const order = [
      "none",
      "novato",
      "cacador",
      "veterano",
      "mestre",
      "lendario",
    ];
    if (!prev || order.indexOf(a.tier) > order.indexOf(prev)) {
      best.set(a.badgeId, a.tier as BadgeTier);
    }
  }
  const accessories: PetAccessory[] = [...best.entries()].map(
    ([badgeId, tier]) => ({
      badgeId: badgeId as BadgeId,
      item: accessoryForBadge(badgeId as BadgeId),
      tier,
      material: accessoryMaterial(tier),
      visible: pet.accessories.includes(badgeId),
    }),
  );

  return {
    species: pet.species,
    name: pet.name,
    hatched,
    hidden: pet.hidden,
    level: hatched ? progress.level : 0,
    sparks: pet.sparks,
    into: progress.into,
    span: progress.span,
    progress: progress.ratio,
    stage,
    stageKey,
    aura,
    mood: latest ? asMood(latest.mood) : "normal",
    crack: crackLevel({ hasPendingVerification: pending > 0 }),
    lastFeed: latest
      ? {
          cycleDate: day(latest.cycleDate),
          sparks: latest.sparks,
          breakdown: readBreakdown(latest.breakdown),
          mood: asMood(latest.mood),
        }
      : null,
    recent: feeds.slice(0, 7).map((feed) => ({
      cycleDate: day(feed.cycleDate),
      sparks: feed.sparks,
      mood: asMood(feed.mood),
    })),
    fedDays,
    activeDays,
    accessories,
    mainVocation: characters[0]?.vocation ?? null,
    showMeal,
    showEvolution,
    showWelcomeBack,
    settings: {
      showOnProfile: pet.showOnProfile,
      showOnRiseCard: pet.showOnRiseCard,
      showOnOverlay: pet.showOnOverlay,
      showInParty: pet.showInParty,
      showDeathMood: pet.showDeathMood,
      weeklyRecap: pet.weeklyRecap,
      motion: pet.motion,
    },
  };
}

export type PetPlace = "profile" | "party" | "riseCard" | "overlay";

export interface PublicPet {
  userId: string;
  species: PetSpecies;
  name: string | null;
  level: number;
  stage: PetStage;
  aura: boolean;
  mood: PetMood;
  accessories: string[];
  motion: "system" | "always" | "static";
}

const PLACE_FLAG = {
  profile: "showOnProfile",
  party: "showInParty",
  riseCard: "showOnRiseCard",
  overlay: "showOnOverlay",
} as const;

/**
 * Pets other people may see in one place: hatched, not hidden, and allowed
 * there by the owner. Keyed by user id.
 */
export async function loadPublicPets(
  db: Pick<PrismaClient, "pet" | "character" | "characterAchievement">,
  userIds: string[],
  place: PetPlace,
): Promise<Map<string, PublicPet>> {
  const out = new Map<string, PublicPet>();
  if (userIds.length === 0) return out;
  const pets = await db.pet.findMany({
    where: {
      userId: { in: userIds },
      hidden: false,
      hatchedAt: { not: null },
      [PLACE_FLAG[place]]: true,
    },
    include: { feeds: { orderBy: { cycleDate: "desc" }, take: 1 } },
  });
  if (pets.length === 0) return out;
  const legendary = await db.characterAchievement.findMany({
    where: {
      tier: "lendario",
      character: { userId: { in: pets.map((pet) => pet.userId) } },
    },
    select: { character: { select: { userId: true } } },
  });
  const withAura = new Set(legendary.map((row) => row.character.userId));
  for (const pet of pets) {
    const { level } = levelProgress(pet.sparks);
    const { stage, aura } = stageFor(level, withAura.has(pet.userId), true);
    out.set(pet.userId, {
      userId: pet.userId,
      species: pet.species,
      name: pet.name,
      level,
      stage,
      aura,
      mood: pet.feeds[0] ? asMood(pet.feeds[0].mood) : "normal",
      accessories: pet.accessories,
      motion: pet.motion,
    });
  }
  return out;
}

export { closedSnapshotDateKey };

/**
 * The pet to show on a public profile: only the owner's main character (the
 * verified one with the most experience), and only if the pet is visible
 * on profiles.
 */
export async function getProfilePet(
  db: Pick<PrismaClient, "pet" | "character" | "characterAchievement">,
  characterName: string,
): Promise<PublicPet | null> {
  const character = await db.character.findFirst({
    where: { name: characterName, verified: true, userId: { not: null } },
    select: { id: true, userId: true },
  });
  if (!character?.userId) return null;
  const main = await db.character.findFirst({
    where: { userId: character.userId, verified: true },
    orderBy: { experience: "desc" },
    select: { id: true },
  });
  if (main?.id !== character.id) return null;
  const pets = await loadPublicPets(db, [character.userId], "profile");
  return pets.get(character.userId) ?? null;
}
