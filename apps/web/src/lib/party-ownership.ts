export interface PartyOwnershipParty {
  createdBy: string;
  creator?: { email?: string | null } | null;
  members: Array<{
    isLeader: boolean;
    user?: { email?: string | null } | null;
  }>;
}

// session.user.id carries the OAuth provider id (no adapter is configured),
// while Party.createdBy / PartyMember.userId store the local DB UUID. Email is
// the only identity shared by both namespaces, so ownership must resolve
// through it — the same join key used by getAuthenticatedUser() server-side.
export function isPartyOwner(
  party: PartyOwnershipParty,
  viewerEmail?: string | null,
): boolean {
  if (!viewerEmail) return false;
  const normalized = viewerEmail.toLowerCase();

  if (party.creator?.email?.toLowerCase() === normalized) return true;

  return party.members.some(
    (member) =>
      member.isLeader && member.user?.email?.toLowerCase() === normalized,
  );
}
