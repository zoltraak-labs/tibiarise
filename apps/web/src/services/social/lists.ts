import { Prisma } from "@tibiarise/database";
import { prisma } from "@/lib/db";
import { countFollows } from "./follow";
import { avatarsFor, toSocialCharacter } from "./rows";
import type { FollowListPage, FollowListRowData, SocialViewer } from "./types";

export const FOLLOW_PAGE_SIZE = 30;

interface Row {
  id: string;
  name: string;
  vocation: string | null;
  world: string;
  level: number;
  verified: boolean | null;
  frameTier: string | null;
  createdAt: Date;
  viewerFollows: boolean;
  followsViewer: boolean;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

/**
 * One page of who follows a character, or who it follows.
 *
 * The counters are public, the names follow the owner's settings:
 * "followers" needs `showFollowers`, "following" needs `showFollowing`, unless
 * the viewer owns the character. A character nobody owns has no setting and
 * stays open. In a followers list, a follower whose owner keeps "who I follow"
 * private is left out (unless it is the viewer's own), so the list cannot be
 * used to read around that setting.
 *
 * Order: characters the viewer's active character already follows first,
 * then the newest follow.
 */
export async function listFollows(input: {
  characterName: string;
  kind: "followers" | "following";
  viewer: SocialViewer | null;
  q?: string;
  page?: number;
}): Promise<FollowListPage | null> {
  const character = await prisma.character.findFirst({
    where: { name: { equals: input.characterName, mode: "insensitive" } },
    select: {
      id: true,
      userId: true,
      user: { select: { showFollowers: true, showFollowing: true } },
    },
  });
  if (!character) return null;

  const counts = await countFollows(character.id);
  const total =
    input.kind === "followers" ? counts.followers : counts.following;

  const isOwner =
    !!input.viewer &&
    !!character.userId &&
    input.viewer.userId === character.userId;
  const allowed =
    isOwner ||
    !character.user ||
    (input.kind === "followers"
      ? character.user.showFollowers
      : character.user.showFollowing);
  if (!allowed) {
    return { kind: input.kind, total, rows: [], hasMore: false, hidden: true };
  }

  const page = Math.max(1, input.page ?? 1);
  const offset = (page - 1) * FOLLOW_PAGE_SIZE;
  const viewerChar = input.viewer?.active?.id ?? null;
  const viewerUser = input.viewer?.userId ?? null;
  const q = input.q?.trim();
  const search = q
    ? Prisma.sql`AND c.name ILIKE ${`%${escapeLike(q)}%`}`
    : Prisma.empty;

  const isFollowers = input.kind === "followers";
  // The listed character is the follower in "followers", the followed one in
  // "following".
  const listed = isFollowers
    ? Prisma.sql`f."followerCharacterId"`
    : Prisma.sql`f."followedCharacterId"`;
  const anchor = isFollowers
    ? Prisma.sql`f."followedCharacterId"`
    : Prisma.sql`f."followerCharacterId"`;
  const hideSetting = isFollowers
    ? Prisma.sql`AND (u.id IS NULL OR u."showFollowing" = true OR u.id = ${viewerUser}::text)`
    : Prisma.empty;

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT c.id, c.name, c.vocation, c.world, c.level, c.verified,
           c."frameTier", f."createdAt",
           EXISTS (
             SELECT 1 FROM "Follow" v
             WHERE v."followerCharacterId" = ${viewerChar}::text
               AND v."followedCharacterId" = c.id
           ) AS "viewerFollows",
           EXISTS (
             SELECT 1 FROM "Follow" b
             WHERE b."followerCharacterId" = c.id
               AND b."followedCharacterId" = ${viewerChar}::text
           ) AS "followsViewer"
    FROM "Follow" f
    JOIN "Character" c ON c.id = ${listed}
    LEFT JOIN "User" u ON u.id = c."userId"
    WHERE ${anchor} = ${character.id}
      ${search}
      ${hideSetting}
    ORDER BY "viewerFollows" DESC, f."createdAt" DESC, c.name ASC
    LIMIT ${FOLLOW_PAGE_SIZE + 1} OFFSET ${offset}`;

  const pageRows = rows.slice(0, FOLLOW_PAGE_SIZE);
  const avatars = await avatarsFor(pageRows.map((r) => r.id));
  const own = new Set(input.viewer?.characters.map((c) => c.id) ?? []);
  const mapped: FollowListRowData[] = pageRows.map((row) => ({
    ...toSocialCharacter(row, avatars),
    viewerFollows: row.viewerFollows,
    followsViewer: row.followsViewer,
    isViewer: own.has(row.id),
    followedAt: row.createdAt.toISOString(),
  }));
  return {
    kind: input.kind,
    total,
    rows: mapped,
    hasMore: rows.length > FOLLOW_PAGE_SIZE,
    hidden: false,
  };
}
