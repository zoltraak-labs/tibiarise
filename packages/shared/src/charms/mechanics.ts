import type { CharmMechanics } from "./types";

export const CAP_MULT = 2;
export const CARNAGE_CAP_MULT = 6;
export const OVER_TARGET_FRACTION = 0.08;

export const CHARM_MECHANICS: Record<string, CharmMechanics> = {
  carnage: {
    id: "carnage",
    kind: "aoe-onkill",
    element: "physical",
    procChance: 0.22,
    offensive: true,
  },
  curse: {
    id: "curse",
    kind: "elemental",
    element: "death",
    procChance: 0.11,
    offensive: true,
  },
  divineWrath: {
    id: "divineWrath",
    kind: "elemental",
    element: "holy",
    procChance: 0.11,
    offensive: true,
  },
  dodge: {
    id: "dodge",
    kind: "defensive",
    procChance: 0,
    offensive: false,
  },
  enflame: {
    id: "enflame",
    kind: "elemental",
    element: "fire",
    procChance: 0.11,
    offensive: true,
  },
  freeze: {
    id: "freeze",
    kind: "elemental",
    element: "ice",
    procChance: 0.11,
    offensive: true,
  },
  lowBlow: {
    id: "lowBlow",
    kind: "crit",
    procChance: 0.09,
    offensive: false,
  },
  overpower: {
    id: "overpower",
    kind: "self-health",
    procChance: 0.11,
    offensive: true,
  },
  overflux: {
    id: "overflux",
    kind: "self-mana",
    procChance: 0.11,
    offensive: true,
  },
  parry: {
    id: "parry",
    kind: "defensive",
    procChance: 0,
    offensive: false,
  },
  poison: {
    id: "poison",
    kind: "elemental",
    element: "earth",
    procChance: 0.11,
    offensive: true,
  },
  savageBlow: {
    id: "savageBlow",
    kind: "crit",
    procChance: 0.44,
    offensive: false,
  },
  wound: {
    id: "wound",
    kind: "elemental",
    element: "physical",
    procChance: 0.11,
    offensive: true,
  },
  zap: {
    id: "zap",
    kind: "elemental",
    element: "energy",
    procChance: 0.11,
    offensive: true,
  },
};
