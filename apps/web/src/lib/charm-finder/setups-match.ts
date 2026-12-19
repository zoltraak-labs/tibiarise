import type { CharmSetup } from "@tibiarise/shared/charms";

/** Creature→charm pairs, ignoring order, so two strategies can be compared. */
export function assignmentSignature(setup: CharmSetup): string {
  return [...setup.assignments]
    .map((assignment) => `${assignment.creatureName}\0${assignment.charmId}`)
    .sort()
    .join("\n");
}

/** True when every strategy produced the same charm placement. */
export function setupsShareSameResult(setups: CharmSetup[]): boolean {
  if (setups.length < 2) return false;
  const first = assignmentSignature(setups[0]);
  return setups.every((setup) => assignmentSignature(setup) === first);
}
