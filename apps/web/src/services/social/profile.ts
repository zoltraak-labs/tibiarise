import {
  SOCIAL_NETWORKS,
  sanitizeSocialLinks,
  socialUrl,
  summarizeMutuals,
} from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import { FEED_DAYS, getEvents, sinceKey } from "./events";
import { countFollows } from "./follow";
import { avatarsFor, CHARACTER_SELECT, toSocialCharacter } from "./rows";
import type { SocialProfile, SocialViewer } from "./types";

/**
 * The social block of a character page: public counters, the viewer's follow
 * state, mutuals, and, for a verified character only, the owner's social
 * links, other characters and recent activity.
 *
 * Never throws for a missing character: returns null.
 */
export async function getSocialProfile(
  characterName: string,
  viewer: SocialViewer | null,
): Promise<SocialProfile | null> {
  const character = await prisma.character.findFirst({
    where: { name: { equals: characterName, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      verified: true,
      userId: true,
      showSocialLinks: true,
      user: {
        select: {
          socialLinks: true,
          showOtherCharacters: true,
        },
      },
    },
  });
  if (!character) return null;
  const verified = character.verified === true && !!character.user;
  const viewerChar = viewer?.active?.id ?? null;
  const own = new Set(viewer?.characters.map((c) => c.id) ?? []);

  const [counts, followingRow, mutualRows, others, recent] = await Promise.all([
    countFollows(character.id),
    viewerChar
      ? prisma.follow.findUnique({
          where: {
            followerCharacterId_followedCharacterId: {
              followerCharacterId: viewerChar,
              followedCharacterId: character.id,
            },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    viewerChar
      ? prisma.$queryRaw<{ name: string }[]>`
          SELECT c.name
          FROM "Follow" mine
          JOIN "Follow" theirs
            ON theirs."followerCharacterId" = mine."followedCharacterId"
           AND theirs."followedCharacterId" = ${character.id}
          JOIN "Character" c ON c.id = mine."followedCharacterId"
          WHERE mine."followerCharacterId" = ${viewerChar}
          ORDER BY mine."createdAt" DESC
          LIMIT 50`
      : Promise.resolve([]),
    verified && character.user?.showOtherCharacters && character.userId
      ? prisma.character.findMany({
          where: {
            userId: character.userId,
            verified: true,
            hiddenFromOwnerList: false,
            id: { not: character.id },
          },
          orderBy: { level: "desc" },
          select: CHARACTER_SELECT,
        })
      : Promise.resolve([]),
    verified
      ? getEvents(
          [character.id],
          sinceKey(FEED_DAYS * 6),
          new Map([[character.id, character.name]]),
        )
      : Promise.resolve([]),
  ]);

  const avatars = await avatarsFor(others.map((o) => o.id));
  const otherCounts = await Promise.all(
    others.map((o) =>
      prisma.follow.count({ where: { followedCharacterId: o.id } }),
    ),
  );
  const otherFollowed = viewerChar
    ? new Set(
        (
          await prisma.follow.findMany({
            where: {
              followerCharacterId: viewerChar,
              followedCharacterId: { in: others.map((o) => o.id) },
            },
            select: { followedCharacterId: true },
          })
        ).map((f) => f.followedCharacterId),
      )
    : new Set<string>();

  const stored = sanitizeSocialLinks(character.user?.socialLinks);
  const links =
    verified && character.showSocialLinks
      ? SOCIAL_NETWORKS.flatMap((network) =>
          stored[network]
            ? [
                {
                  network,
                  handle: stored[network],
                  url: socialUrl(network, stored[network]),
                },
              ]
            : [],
        )
      : [];

  // Newest three events, one per kind first so a busy week does not bury a record.
  const byType = new Map<string, (typeof recent)[number]>();
  for (const e of [...recent].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey),
  )) {
    if (!byType.has(e.type)) byType.set(e.type, e);
  }
  const shown = [...byType.values()].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey),
  );

  return {
    characterId: character.id,
    followers: counts.followers,
    following: counts.following,
    viewer: {
      signedIn: !!viewer,
      active: viewer?.active
        ? { id: viewer.active.id, name: viewer.active.name }
        : null,
      characters:
        viewer?.characters.map((c) => ({ id: c.id, name: c.name })) ?? [],
      isOwnCharacter: own.has(character.id),
      following: !!followingRow,
    },
    mutuals: summarizeMutuals(mutualRows.map((r) => r.name)),
    links,
    others: others.map((row, i) => ({
      ...toSocialCharacter(row, avatars),
      followers: otherCounts[i],
      viewerFollows: otherFollowed.has(row.id),
      isViewer: own.has(row.id),
    })),
    recent: shown,
  };
}
