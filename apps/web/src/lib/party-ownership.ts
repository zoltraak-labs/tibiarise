export interface PartyOwnershipParty {
  /** Set by the party-manager API from the local user id of the session. */
  viewerIsOwner?: boolean | null;
}

// session.user.id carries the OAuth provider id (no adapter is configured),
// while Party.createdBy stores the local DB UUID. The API resolves the session
// to the local user and compares there, so the browser no longer needs (or
// receives) member emails to tell whether the viewer owns the party.
export function isPartyOwner(party: PartyOwnershipParty): boolean {
  return party.viewerIsOwner === true;
}
