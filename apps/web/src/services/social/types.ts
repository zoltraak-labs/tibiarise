import type {
  BadgeTier,
  FeedEvent,
  MutualSummary,
  SocialLinks,
  SocialNetwork,
} from "@tibiarise/shared";

/** A character as the social lists and cards show it. */
export interface SocialCharacter {
  id: string;
  name: string;
  vocation: string | null;
  world: string;
  level: number;
  verified: boolean;
  tier: BadgeTier;
  avatarUrl: string | null;
}

export interface FollowListRowData extends SocialCharacter {
  /** The viewer's active character follows this one. */
  viewerFollows: boolean;
  /** This one follows the viewer's active character. */
  followsViewer: boolean;
  /** The row is one of the viewer's own characters. */
  isViewer: boolean;
  followedAt: string;
}

export interface FollowListPage {
  kind: "followers" | "following";
  total: number;
  rows: FollowListRowData[];
  hasMore: boolean;
  /** Names are hidden: the owner keeps this list private. */
  hidden: boolean;
}

export interface SocialViewer {
  userId: string;
  characters: { id: string; name: string; vocation: string | null }[];
  /** The character that follows: the user's pick, else the first one. */
  active: { id: string; name: string; vocation: string | null } | null;
}

export interface SocialProfile {
  characterId: string;
  followers: number;
  following: number;
  viewer: {
    signedIn: boolean;
    active: { id: string; name: string } | null;
    characters: { id: string; name: string }[];
    isOwnCharacter: boolean;
    following: boolean;
  };
  mutuals: MutualSummary;
  links: { network: SocialNetwork; handle: string; url: string }[];
  others: (SocialCharacter & {
    followers: number;
    viewerFollows: boolean;
    isViewer: boolean;
  })[];
  recent: FeedEvent[];
}

export interface FeedData {
  events: FeedEvent[];
  /** Vocation and frame of each character that shows up in `events`, by name. */
  people: Record<string, { vocation: string | null; tier: BadgeTier }>;
  followingCount: number;
  yesterday: {
    dateKey: string;
    rows: {
      name: string;
      vocation: string | null;
      tier: BadgeTier;
      xp: number;
      you: boolean;
    }[];
  } | null;
  suggestions: SocialCharacter[];
}

export interface SocialSettingsData {
  followAsCharacterId: string | null;
  links: SocialLinks;
  showOtherCharacters: boolean;
  showFollowing: boolean;
  showFollowers: boolean;
  characters: {
    id: string;
    name: string;
    vocation: string | null;
    world: string;
    level: number;
    verified: boolean;
    tier: BadgeTier;
    showSocialLinks: boolean;
    hiddenFromOwnerList: boolean;
  }[];
}
