import { CAP_MULT, CARNAGE_CAP_MULT, OVER_TARGET_FRACTION } from "./mechanics";
import type {
  CharacterStats,
  CharmElement,
  CharmMechanics,
  NormalizedCreature,
} from "./types";

/**
 * Returns the elemental modifier fraction for a creature.
 * If the element mod is missing, undefined, or invalid, defaults to 1.0 (normal).
 */
export function elementMod(
  creature: NormalizedCreature,
  element?: CharmElement,
): number {
  if (!element) {
    return 1.0;
  }
  const mod = creature.mods[element];
  return mod === undefined || Number.isNaN(mod) ? 1.0 : mod;
}

/**
 * Calculates pre-mitigation per-proc damage for a charm on a specific creature.
 */
export function perProcDamage(
  charm: CharmMechanics,
  creature: NormalizedCreature,
  char: CharacterStats,
): number {
  if (!charm.offensive) {
    return 0;
  }

  switch (charm.kind) {
    case "elemental": {
      const mod = elementMod(creature, charm.element);
      if (mod === 0) {
        return 0;
      }
      const baseDmg = 0.05 * creature.maxHp;
      const cap = CAP_MULT * char.level;
      // A negative modifier means the creature absorbs the element: the charm
      // deals nothing, so it must never show as negative damage.
      return Math.max(0, Math.min(baseDmg, cap) * mod);
    }

    case "aoe-onkill": {
      const mod = elementMod(creature, "physical");
      if (mod === 0) {
        return 0;
      }
      const baseDmg = 0.15 * creature.maxHp;
      const cap = CARNAGE_CAP_MULT * char.level;
      return Math.max(0, Math.min(baseDmg, cap) * mod);
    }

    case "self-health": {
      if (char.hp <= 0 || creature.maxHp <= 0) {
        return 0;
      }
      const baseDmg = 0.05 * char.hp;
      const cap = OVER_TARGET_FRACTION * creature.maxHp;
      return Math.min(baseDmg, cap);
    }

    case "self-mana": {
      if (char.mana <= 0 || creature.maxHp <= 0) {
        return 0;
      }
      const baseDmg = 0.025 * char.mana;
      const cap = OVER_TARGET_FRACTION * creature.maxHp;
      return Math.min(baseDmg, cap);
    }

    default:
      return 0;
  }
}
