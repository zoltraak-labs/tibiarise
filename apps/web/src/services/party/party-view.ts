import { AVATAR_PHOTO_SELECT } from "@/services/character-images/avatar-photo";

/**
 * What the party dashboard shows of a member. Users are never included:
 * every member would otherwise receive every other member's email.
 */
export const PARTY_MEMBER_VIEW_SELECT = {
  id: true,
  partyId: true,
  characterId: true,
  isLeader: true,
  joinedAt: true,
  character: {
    select: {
      id: true,
      name: true,
      world: true,
      level: true,
      vocation: true,
      formerNames: true,
      images: AVATAR_PHOTO_SELECT,
    },
  },
} as const;

/**
 * Party fields the dashboard reads. inviteCode stays server-side: invite
 * links are signed tokens built from it by getInviteLink.
 */
export const PARTY_VIEW_SELECT = {
  id: true,
  name: true,
  description: true,
  slug: true,
  isPublic: true,
  publicView: true,
  isActive: true,
  maxMembers: true,
  playerMappings: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * The browser only knows the OAuth id and email of its session, not the local
 * user id, so ownership is resolved here and sent as a flag.
 */
export function viewerIsOwner(
  party: { createdBy: string },
  viewerUserId: string,
): boolean {
  return party.createdBy === viewerUserId;
}
