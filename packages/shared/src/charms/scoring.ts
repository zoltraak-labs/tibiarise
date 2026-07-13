import { elementMod, perProcDamage } from "./damage";
import type {
  CharacterStats,
  CharmMechanics,
  CharmSetup,
  NormalizedCreature,
  ScoredAssignment,
} from "./types";

export const AVG_ATTACK_DAMAGE = 400; // Estimated average player attack damage per turn
export const CARNAGE_AOE_DENSITY = 2.5; // Average number of monsters hit by Carnage AoE

/**
 * Calculates the score for a specific charm assigned to a creature.
 * - Elemental / self charms trigger on attack: expected total damage is proportional to kills * maxHp * procChance * perProcDamage.
 * - Carnage triggers on kill (once per monster): expected total damage is proportional to kills * procChance * perProcDamage * density.
 *   To scale it to the same unit as elemental charms, we multiply Carnage by average attack damage.
 */
export function pairScore(
  charm: CharmMechanics,
  creature: NormalizedCreature,
  char: CharacterStats,
): number {
  const dmg = perProcDamage(charm, creature, char);
  if (dmg <= 0) {
    return 0;
  }
  if (charm.kind === "aoe-onkill") {
    return (
      creature.kills *
      charm.procChance *
      dmg *
      CARNAGE_AOE_DENSITY *
      AVG_ATTACK_DAMAGE
    );
  }
  return creature.kills * creature.maxHp * charm.procChance * dmg;
}

interface ScoredPair {
  creature: NormalizedCreature;
  charm: CharmMechanics;
  perProcDamage: number;
  procChance: number;
  elementMod: number;
  score: number;
}

/**
 * Generates a one-line rationale for a charm recommendation.
 */
export function generateRationale(pair: ScoredPair): string {
  const { charm, creature } = pair;
  const mod = pair.elementMod;

  if (charm.kind === "aoe-onkill") {
    return "high-proc-aoe"; // i18n key or code
  }
  if (charm.kind === "self-health" || charm.kind === "self-mana") {
    return charm.kind; // "self-health" or "self-mana"
  }
  if (mod > 1.0) {
    return "weakness-exploit";
  }
  return "highest-damage";
}

/**
 * Greedily assigns charms to creatures.
 * - Each charm can be assigned to at most 1 creature.
 * - Each creature can be assigned at most 1 Major offensive charm.
 * - Total assignments <= budget.
 */
export function assign(
  charms: CharmMechanics[],
  creatures: NormalizedCreature[],
  char: CharacterStats,
  opts: { budget: number | "unlimited"; weaknessOnly?: boolean },
): ScoredAssignment[] {
  const budget = opts.budget === "unlimited" ? Infinity : opts.budget;
  const weaknessOnly = !!opts.weaknessOnly;

  // Generate all possible scored pairs
  const pairs: ScoredPair[] = [];
  for (const creature of creatures) {
    for (const charm of charms) {
      if (!charm.offensive) {
        continue;
      }
      const mod = elementMod(creature, charm.element);
      if (weaknessOnly && mod <= 1.0) {
        continue;
      }

      const score = pairScore(charm, creature, char);
      if (score <= 0) {
        continue;
      }

      pairs.push({
        creature,
        charm,
        perProcDamage: perProcDamage(charm, creature, char),
        procChance: charm.procChance,
        elementMod: mod,
        score,
      });
    }
  }

  // Sort pairs deterministically: score desc, kills desc, creatureName asc, charmId asc
  pairs.sort((a, b) => {
    if (Math.abs(a.score - b.score) > 1e-5) {
      return b.score - a.score;
    }
    if (a.creature.kills !== b.creature.kills) {
      return b.creature.kills - a.creature.kills;
    }
    const nameCmp = a.creature.name.localeCompare(b.creature.name);
    if (nameCmp !== 0) {
      return nameCmp;
    }
    return a.charm.id.localeCompare(b.charm.id);
  });

  const assignments: ScoredAssignment[] = [];
  const assignedCreatures = new Set<string>();
  const assignedCharms = new Set<string>();

  for (const pair of pairs) {
    if (assignments.length >= budget) {
      break;
    }
    if (
      assignedCreatures.has(pair.creature.name) ||
      assignedCharms.has(pair.charm.id)
    ) {
      continue;
    }

    assignedCreatures.add(pair.creature.name);
    assignedCharms.add(pair.charm.id);

    assignments.push({
      creatureName: pair.creature.name,
      charmId: pair.charm.id,
      perProcDamage: pair.perProcDamage,
      procChance: pair.procChance,
      elementMod: pair.elementMod,
      element: pair.charm.element,
      score: pair.score,
      rationale: generateRationale(pair),
    });
  }

  return assignments;
}

/**
 * Builds the three strategically distinct setups: Max Damage, Slot-budget Optimal, and Weakness-exploit.
 */
export function buildSetups(
  charms: CharmMechanics[],
  creatures: NormalizedCreature[],
  char: CharacterStats,
  budget: number | "unlimited",
): CharmSetup[] {
  // 1. Max Damage (ignores budget constraint, i.e., budget = unlimited)
  const maxDamageAssignments = assign(charms, creatures, char, {
    budget: "unlimited",
  });
  const maxDamageScore = maxDamageAssignments.reduce(
    (sum, a) => sum + a.score,
    0,
  );

  const setups: CharmSetup[] = [];

  // Strategy 1: max-damage
  setups.push({
    strategy: "max-damage",
    assignments: maxDamageAssignments,
    totalScore: maxDamageScore,
    efficiency: 100, // Reference point
  });

  // Strategy 2: slot-budget
  const budgetAssignments = assign(charms, creatures, char, { budget });
  const budgetScore = budgetAssignments.reduce((sum, a) => sum + a.score, 0);
  setups.push({
    strategy: "slot-budget",
    assignments: budgetAssignments,
    totalScore: budgetScore,
    efficiency: maxDamageScore > 0 ? (budgetScore / maxDamageScore) * 100 : 0,
  });

  // Strategy 3: weakness-exploit (mod > 1.0, honors budget)
  const weaknessAssignments = assign(charms, creatures, char, {
    budget,
    weaknessOnly: true,
  });
  const weaknessScore = weaknessAssignments.reduce(
    (sum, a) => sum + a.score,
    0,
  );
  setups.push({
    strategy: "weakness-exploit",
    assignments: weaknessAssignments,
    totalScore: weaknessScore,
    efficiency: maxDamageScore > 0 ? (weaknessScore / maxDamageScore) * 100 : 0,
  });

  return setups;
}
