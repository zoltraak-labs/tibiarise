export type CharmElement =
  | "physical" | "fire" | "earth" | "ice" | "energy" | "death" | "holy";

export type CharmKind =
  | "elemental"    // Wound, Enflame, Poison, Freeze, Zap, Curse, Divine Wrath
  | "aoe-onkill"   // Carnage
  | "self-health"  // Overpower
  | "self-mana"    // Overflux
  | "crit"         // Low Blow, Savage Blow — informational, never scored
  | "defensive";   // Dodge, Parry — excluded

export interface CharmMechanics {
  id: string;                // "wound", "carnage", "overpower", ...
  kind: CharmKind;
  element?: CharmElement;    // elemental + Carnage (physical)
  procChance: number;        // tier-3 fraction (0.11 elemental, 0.22 Carnage)
  offensive: boolean;        // false => crit/defensive => excluded from optimizer
}

export interface NormalizedCreature {
  name: string;
  kills: number;
  maxHp: number;
  mods: Record<CharmElement, number>;   // 1.0 = normal, >1 weak, <1 resist, 0 immune
}

export interface CharacterStats {
  level: number;
  hp: number;
  mana: number;
}

export interface ScoredAssignment {
  creatureName: string;
  charmId: string;
  perProcDamage: number;     // capped, pre-mitigation, post-mod
  procChance: number;
  elementMod: number;        // 1.10 => rendered "110%"
  element?: CharmElement;
  score: number;
  rationale: string;         // i18n key + params resolved in web, or a rationale code
}

export type SetupStrategy = "max-damage" | "slot-budget" | "weakness-exploit";

export interface CharmSetup {
  strategy: SetupStrategy;
  assignments: ScoredAssignment[];
  totalScore: number;
  efficiency: number;        // % of max-damage total
}
