/**
 * Who may see which Retrospectibia series.
 *
 * Public, same as the character profile: experience snapshots, the companion
 * timeline except types the owner hid, hunts of public active parties, and
 * achievements other than Gold Hunter.
 *
 * Profit (solo entries, a character's share of party hunts and sold drops,
 * and the Gold Hunter badge) is on the public profile only when the owner
 * turned on showProfitOnHome. The verified owner also sees it while signed
 * in, the same way the profit manager does.
 *
 * Hunts of parties that are not public are owner-only, matching
 * getCharacterUnifiedProfit's isViewerOwner flag. Typing a name never
 * satisfies either check.
 */
export interface RetrospectiveAccessInput {
  viewerUserId: string | null;
  characterUserId: string | null;
  verified: boolean;
  showProfitOnHome: boolean;
}

export interface RetrospectiveAccess {
  includeProfit: boolean;
  includePrivateHunts: boolean;
}

export function retrospectiveAccess(
  input: RetrospectiveAccessInput,
): RetrospectiveAccess {
  const isOwner = Boolean(
    input.verified &&
      input.viewerUserId &&
      input.characterUserId &&
      input.viewerUserId === input.characterUserId,
  );
  return {
    includeProfit: isOwner || input.showProfitOnHome,
    includePrivateHunts: isOwner,
  };
}
