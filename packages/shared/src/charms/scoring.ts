import { elementMod, perProcDamage } from "./damage";
import type {
  CharacterStats,
  CharmMechanics,
  CharmSetup,
  NormalizedCreature,
  ScoredAssignment,
} from "./types";

export const AVG_ATTACK_DAMAGE = 400; // Reference average attack damage per turn at AVG_ATTACK_REFERENCE_LEVEL
export const AVG_ATTACK_REFERENCE_LEVEL = 300;
export const MIN_AVG_ATTACK_DAMAGE = 50;
export const CARNAGE_AOE_DENSITY = 2.5; // Average number of monsters hit by Carnage AoE

/**
 * Estimates a character's average damage per attack from its level.
 *
 * Tibia damage formulas add a level/5 term to skill or magic level terms that
 * also climb with level, so damage grows roughly linearly with level. This is
 * a first-order fit calibrated so level 300 keeps the historical 400; it
 * ignores vocation, gear and skills, which the inputs don't carry. Floored so
 * low levels never divide the attack count by a tiny number.
 */
export function estimateAvgAttackDamage(level: number): number {
  if (!Number.isFinite(level) || level <= 0) {
    return AVG_ATTACK_DAMAGE;
  }
  return Math.max(
    MIN_AVG_ATTACK_DAMAGE,
    (AVG_ATTACK_DAMAGE / AVG_ATTACK_REFERENCE_LEVEL) * level,
  );
}

/**
 * Calculates the score for a specific charm assigned to a creature.
 * - Elemental / self charms trigger on attack: expected total damage is proportional to kills * maxHp * procChance * perProcDamage.
 * - Carnage triggers on kill (once per monster): expected total damage is proportional to kills * procChance * perProcDamage * density.
 *   To scale it to the same unit as elemental charms, we multiply Carnage by average attack damage
 *   (maxHp / avgAttackDamage is the number of attacks, and so of elemental proc chances, per kill).
 */
export function pairScore(
  charm: CharmMechanics,
  creature: NormalizedCreature,
  char: CharacterStats,
  avgAttackDamage = estimateAvgAttackDamage(char.level),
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
      avgAttackDamage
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

const SCORE_EPSILON = 1e-9;
// 2^16 subset states per creature is the most the exact assignment allows.
const MAX_EXACT_CHARMS = 16;

function sameScore(a: number, b: number): boolean {
  return (
    Math.abs(a - b) <= SCORE_EPSILON * Math.max(1, Math.abs(a), Math.abs(b))
  );
}

// Display order: score desc, kills desc, creatureName asc, charmId asc.
function comparePairs(a: ScoredPair, b: ScoredPair): number {
  if (!sameScore(a.score, b.score)) {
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
}

function popcount(mask: number): number {
  let count = 0;
  for (let m = mask; m; m &= m - 1) count++;
  return count;
}

/**
 * Assigns charms to creatures maximizing the total score.
 * - Each charm can be assigned to at most 1 creature.
 * - Each creature can be assigned at most 1 Major offensive charm.
 * - Total assignments <= budget.
 *
 * This is a maximum-weight bipartite matching with a cardinality limit. The
 * charm catalogue is small (~10 offensive charms), so an exact dynamic program
 * over subsets of used charms is cheap: O(creatures * 2^charms * charms).
 * Ties between equally good setups resolve deterministically: creatures are
 * visited in display order and each one prefers its best charm, then the
 * lowest charm id, then no charm.
 */
export function assign(
  charms: CharmMechanics[],
  creatures: NormalizedCreature[],
  char: CharacterStats,
  opts: { budget: number | "unlimited"; weaknessOnly?: boolean },
): ScoredAssignment[] {
  const budget = opts.budget === "unlimited" ? Infinity : opts.budget;
  const weaknessOnly = !!opts.weaknessOnly;

  // Generate all possible scored pairs, grouped by creature name (a name
  // counts as one creature, like the one-charm-per-creature rule)
  const pairsByCreature = new Map<string, ScoredPair[]>();
  const usableCharms = new Set<CharmMechanics>();
  for (const creature of creatures) {
    if (pairsByCreature.has(creature.name)) {
      continue;
    }
    const pairs: ScoredPair[] = [];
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
      usableCharms.add(charm);
    }
    if (pairs.length > 0) {
      pairs.sort(comparePairs);
      pairsByCreature.set(creature.name, pairs);
    }
  }

  if (budget <= 0 || pairsByCreature.size === 0) {
    return [];
  }

  // Bit index per charm, in charm id order.
  const charmBits = new Map<string, number>();
  for (const charm of [...usableCharms].sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    if (!charmBits.has(charm.id)) charmBits.set(charm.id, charmBits.size);
  }
  if (charmBits.size > MAX_EXACT_CHARMS) {
    throw new Error(
      `assign supports at most ${MAX_EXACT_CHARMS} distinct charms, got ${charmBits.size}`,
    );
  }

  // Visit creatures in display order: kills desc, then name asc.
  const ordered = [...pairsByCreature.values()].sort((a, b) => {
    const [ca, cb] = [a[0].creature, b[0].creature];
    return ca.kills !== cb.kills
      ? cb.kills - ca.kills
      : ca.name.localeCompare(cb.name);
  });
  const stateCount = 1 << charmBits.size;

  // best[i][mask]: highest score reachable from creature i onward when the
  // charms in mask are already taken.
  const best: Float64Array[] = Array.from(
    { length: ordered.length + 1 },
    () => new Float64Array(stateCount),
  );
  for (let i = ordered.length - 1; i >= 0; i--) {
    const pairs = ordered[i];
    const next = best[i + 1];
    const row = best[i];
    for (let mask = 0; mask < stateCount; mask++) {
      let value = next[mask];
      if (popcount(mask) < budget) {
        for (const pair of pairs) {
          const bit = 1 << charmBits.get(pair.charm.id)!;
          if (mask & bit) continue;
          const candidate = pair.score + next[mask | bit];
          if (candidate > value) value = candidate;
        }
      }
      row[mask] = value;
    }
  }

  // Walk the table forward, taking the first choice that stays optimal.
  const chosen: ScoredPair[] = [];
  let mask = 0;
  for (let i = 0; i < ordered.length; i++) {
    const target = best[i][mask];
    if (popcount(mask) < budget) {
      const pick = ordered[i].find((pair) => {
        const bit = 1 << charmBits.get(pair.charm.id)!;
        return (
          !(mask & bit) &&
          sameScore(pair.score + best[i + 1][mask | bit], target)
        );
      });
      // Assigning wins over skipping whenever both reach the optimum.
      if (pick) {
        chosen.push(pick);
        mask |= 1 << charmBits.get(pick.charm.id)!;
      }
    }
  }

  return chosen.sort(comparePairs).map((pair) => ({
    creatureName: pair.creature.name,
    charmId: pair.charm.id,
    perProcDamage: pair.perProcDamage,
    procChance: pair.procChance,
    elementMod: pair.elementMod,
    element: pair.charm.element,
    score: pair.score,
    rationale: generateRationale(pair),
  }));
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
