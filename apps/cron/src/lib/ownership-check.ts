/**
 * Detects a Char Bazaar sale of a verified character. The Bazaar is Tibia's
 * only legitimate way to move a character to another account, and TibiaData
 * exposes two traces of it:
 *
 * - `traded`: true once a character went through the Bazaar. A character
 *   bought before its verification already shows it, so only a change from
 *   false to true while the owner holds the verification counts.
 * - the account creation date, when the account is public. A different date
 *   means the character now lives on another account, which also catches a
 *   resale of a character that was already traded at verification time.
 */
export type OwnershipBaseline = {
  lastTradedFlag: boolean | null;
  accountCreated: string | null;
};

export type OwnershipObservation = {
  traded: boolean | null;
  accountCreated: string | null;
};

export type OwnershipDecision =
  | { kind: "sold"; reason: "tradedFlag" | "accountChanged" }
  | { kind: "unchanged"; baseline: OwnershipBaseline };

export function normalizeAccountCreated(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

export function decideOwnership(
  baseline: OwnershipBaseline,
  observed: OwnershipObservation,
): OwnershipDecision {
  if (baseline.lastTradedFlag === false && observed.traded === true) {
    return { kind: "sold", reason: "tradedFlag" };
  }
  if (
    baseline.accountCreated !== null &&
    observed.accountCreated !== null &&
    baseline.accountCreated !== observed.accountCreated
  ) {
    return { kind: "sold", reason: "accountChanged" };
  }

  // No sale. Refresh the baseline with what we now know: a first
  // observation for characters verified before tracking existed, the
  // flag clearing, or an account that became public. A hidden account
  // (null) keeps the last known date.
  return {
    kind: "unchanged",
    baseline: {
      lastTradedFlag: observed.traded ?? baseline.lastTradedFlag,
      accountCreated: observed.accountCreated ?? baseline.accountCreated,
    },
  };
}
