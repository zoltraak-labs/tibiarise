/** Who can follow whom, and how lists are ordered. Pure, so it is testable. */

export type FollowDenied = "self" | "not_owner" | "unknown_character";

/**
 * A character may follow another when the acting user owns the follower and
 * the two are different characters. Any tracked character can be followed,
 * verified or not.
 */
export function canFollow(input: {
  followerId: string;
  followedId: string;
  followerOwnerId: string | null;
  actingUserId: string;
}): { ok: true } | { ok: false; reason: FollowDenied } {
  if (input.followerId === input.followedId) {
    return { ok: false, reason: "self" };
  }
  if (!input.followerOwnerId || input.followerOwnerId !== input.actingUserId) {
    return { ok: false, reason: "not_owner" };
  }
  return { ok: true };
}

export interface FollowListRow {
  name: string;
  /** The viewer's characters already follow this one. */
  viewerFollows: boolean;
  followedAt: string;
}

/**
 * List order: characters the viewer already follows come first, then newest
 * follow first. Ties fall back to the name so pages stay stable.
 */
export function compareFollowRows(a: FollowListRow, b: FollowListRow): number {
  if (a.viewerFollows !== b.viewerFollows) return a.viewerFollows ? -1 : 1;
  const byDate = b.followedAt.localeCompare(a.followedAt);
  return byDate || a.name.localeCompare(b.name);
}

export type FollowButtonState = "follow" | "following" | "unfollow" | "you";

/** The four states of the follow button, in the order the boards show them. */
export function followButtonState(input: {
  isOwnCharacter: boolean;
  following: boolean;
  hovering: boolean;
}): FollowButtonState {
  if (input.isOwnCharacter) return "you";
  if (!input.following) return "follow";
  return input.hovering ? "unfollow" : "following";
}

export interface MutualSummary {
  /** Up to `show` names, closest first. */
  names: string[];
  /** Mutuals beyond the names shown. */
  more: number;
}

/** "Followed by A, B and N more you follow": names plus the remainder. */
export function summarizeMutuals(names: string[], show = 2): MutualSummary {
  return {
    names: names.slice(0, show),
    more: Math.max(0, names.length - show),
  };
}

export const FEED_FILTERS = ["all", "level", "record", "achievement"] as const;
export type FeedFilter = (typeof FEED_FILTERS)[number];

export function isFeedFilter(value: string | null): value is FeedFilter {
  return (FEED_FILTERS as readonly string[]).includes(value ?? "");
}

export interface FeedEvent {
  type: "level" | "record" | "achievement";
  characterName: string;
  /** Server save the event belongs to (YYYY-MM-DD). */
  dateKey: string;
  /** level reached, XP of the record, or badge id. */
  value: string;
  tier?: string;
  /** XP gained that server save; for levels and records. */
  xpGained?: number;
  /** XP of the record that was beaten. */
  previousBest?: number;
}

export interface FeedGroup {
  dateKey: string;
  events: FeedEvent[];
}

const EVENT_RANK: Record<FeedEvent["type"], number> = {
  achievement: 0,
  record: 1,
  level: 2,
};

/** Events grouped per server save, newest save first; stable inside a group. */
export function groupFeedBySave(
  events: FeedEvent[],
  filter: FeedFilter = "all",
): FeedGroup[] {
  const kept = events.filter((e) => filter === "all" || e.type === filter);
  const groups = new Map<string, FeedEvent[]>();
  for (const event of kept) {
    const list = groups.get(event.dateKey) ?? [];
    list.push(event);
    groups.set(event.dateKey, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, list]) => ({
      dateKey,
      events: list.sort(
        (a, b) =>
          EVENT_RANK[a.type] - EVENT_RANK[b.type] ||
          a.characterName.localeCompare(b.characterName),
      ),
    }));
}

/** Level band for "Para seguir": the viewer's level within ±15%. */
export function levelBand(level: number): { min: number; max: number } {
  return {
    min: Math.max(1, Math.floor(level * 0.85)),
    max: Math.ceil(level * 1.15),
  };
}

/** Frame a profile shows: the owner's pick, never above what is earned. */
export function applyFrameChoice<T extends string>(
  earned: T,
  choice: T | null | undefined,
  order: readonly T[],
): T {
  if (!choice) return earned;
  const e = order.indexOf(earned);
  const c = order.indexOf(choice);
  if (c < 0) return earned;
  return c < e ? choice : earned;
}
