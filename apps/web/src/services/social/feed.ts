import { levelBand } from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import { FEED_DAYS, getEvents, sinceKey } from "./events";
import {
  avatarsFor,
  type RawCharacter,
  toSocialCharacter,
  toTier,
} from "./rows";
import type { FeedData, SocialViewer } from "./types";

const FOLLOWED_CAP = 500;
const FEED_LIMIT = 120;

/**
 * "Quem você segue": level ups, records and achievements of the characters
 * the viewer's active character follows, plus yesterday's top gainers among
 * them and a few characters to follow (same world, level within ±15%).
 */
export async function getFeed(viewer: SocialViewer): Promise<FeedData> {
  const me = viewer.active;
  if (!me) {
    return {
      events: [],
      people: {},
      followingCount: 0,
      yesterday: null,
      suggestions: [],
    };
  }
  const follows = await prisma.follow.findMany({
    where: { followerCharacterId: me.id },
    orderBy: { createdAt: "desc" },
    take: FOLLOWED_CAP,
    select: {
      followed: {
        select: {
          id: true,
          name: true,
          vocation: true,
          frameTier: true,
        },
      },
    },
  });
  const followingCount = await prisma.follow.count({
    where: { followerCharacterId: me.id },
  });
  const followed = follows.map((f) => f.followed);
  const nameById = new Map(followed.map((c) => [c.id, c.name]));
  const events = (
    await getEvents(
      followed.map((c) => c.id),
      sinceKey(FEED_DAYS),
      nameById,
    )
  )
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, FEED_LIMIT);

  // Latest closed server save among the group, then the top five by XP.
  const group = [...followed.map((c) => c.id), me.id];
  const top = await prisma.$queryRaw<
    { characterId: string; dateKey: string; xpGained: bigint }[]
  >`
    SELECT d."characterId", d."dateKey", d."xpGained"
    FROM "DailyExperience" d
    WHERE d."characterId" = ANY(${group}) AND d."spanDays" = 1
      AND d."dateKey" = (
        SELECT max(x."dateKey") FROM "DailyExperience" x
        WHERE x."characterId" = ANY(${group}) AND x."xpGained" > 0
          AND x."dateKey" >= ${sinceKey(7)}
      )
      AND d."xpGained" > 0
    ORDER BY d."xpGained" DESC
    LIMIT 5`;
  const meRow = await prisma.character.findUnique({
    where: { id: me.id },
    select: {
      id: true,
      name: true,
      vocation: true,
      frameTier: true,
      world: true,
      level: true,
    },
  });
  const known = new Map<
    string,
    { name: string; vocation: string | null; frameTier: string | null }
  >(followed.map((c) => [c.id, c]));
  if (meRow) known.set(meRow.id, meRow);
  const yesterday = top.length
    ? {
        dateKey: top[0].dateKey,
        rows: top.flatMap((r) => {
          const c = known.get(r.characterId);
          return c
            ? [
                {
                  name: c.name,
                  vocation: c.vocation,
                  tier: toTier(c.frameTier),
                  xp: Number(r.xpGained),
                  you: r.characterId === me.id,
                },
              ]
            : [];
        }),
      }
    : null;

  let suggestions: FeedData["suggestions"] = [];
  if (meRow) {
    const band = levelBand(meRow.level);
    const rows = await prisma.$queryRaw<RawCharacter[]>`
      SELECT c.id, c.name, c.vocation, c.world, c.level, c.verified, c."frameTier"
      FROM "Character" c
      WHERE c.world = ${meRow.world}
        AND c.level BETWEEN ${band.min} AND ${band.max}
        AND c.id <> ${meRow.id}
        AND NOT EXISTS (
          SELECT 1 FROM "Follow" mine
          WHERE mine."followerCharacterId" = ${meRow.id}
            AND mine."followedCharacterId" = c.id)
        AND (c.verified = true OR EXISTS (
          SELECT 1 FROM "Follow" fa WHERE fa."followedCharacterId" = c.id))
      ORDER BY (SELECT count(*) FROM "Follow" n WHERE n."followedCharacterId" = c.id) DESC,
               c.level DESC
      LIMIT 3`;
    const avatars = await avatarsFor(rows.map((r) => r.id));
    suggestions = rows.map((r) => toSocialCharacter(r, avatars));
  }

  const people = Object.fromEntries(
    followed.map((c) => [
      c.name,
      { vocation: c.vocation, tier: toTier(c.frameTier) },
    ]),
  );
  return { events, people, followingCount, yesterday, suggestions };
}
