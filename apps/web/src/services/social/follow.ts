import { Prisma } from "@tibiarise/database";
import { canFollow } from "@tibiarise/shared";
import { prisma } from "@/lib/db";
import { revalidateCharacterNames } from "@/services/character/character-cache";
import { getSocialViewer } from "./viewer";

export type FollowResult =
  | { ok: true; following: boolean; followers: number }
  | {
      ok: false;
      error: "unauthorized" | "self" | "not_owner" | "not_found" | "invalid";
    };

export async function countFollows(characterId: string) {
  const [followers, following] = await Promise.all([
    prisma.follow.count({ where: { followedCharacterId: characterId } }),
    prisma.follow.count({ where: { followerCharacterId: characterId } }),
  ]);
  return { followers, following };
}

/**
 * The signed-in user follows (or stops following) `targetName` as one of
 * their own characters. `asCharacterId` defaults to their active character.
 * Any tracked character can be followed, verified or not.
 */
export async function setFollow(input: {
  targetName: string;
  follow: boolean;
  asCharacterId?: string | null;
}): Promise<FollowResult> {
  const viewer = await getSocialViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  const followerId = input.asCharacterId ?? viewer.active?.id;
  if (!followerId) return { ok: false, error: "not_owner" };

  const [target, follower] = await Promise.all([
    prisma.character.findFirst({
      where: { name: { equals: input.targetName, mode: "insensitive" } },
      select: { id: true, name: true },
    }),
    prisma.character.findUnique({
      where: { id: followerId },
      select: { id: true, name: true, userId: true },
    }),
  ]);
  if (!target) return { ok: false, error: "not_found" };
  if (!follower) return { ok: false, error: "not_owner" };

  const allowed = canFollow({
    followerId,
    followedId: target.id,
    followerOwnerId: follower.userId,
    actingUserId: viewer.userId,
  });
  if (!allowed.ok)
    return {
      ok: false,
      error:
        allowed.reason === "unknown_character" ? "not_found" : allowed.reason,
    };

  if (input.follow) {
    try {
      await prisma.follow.create({
        data: {
          followerCharacterId: follower.id,
          followedCharacterId: target.id,
        },
      });
    } catch (error) {
      // Already following: the end state is the one asked for.
      if (
        !(
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        )
      ) {
        throw error;
      }
    }
  } else {
    await prisma.follow.deleteMany({
      where: {
        followerCharacterId: follower.id,
        followedCharacterId: target.id,
      },
    });
  }
  const { followers } = await countFollows(target.id);
  revalidateCharacterNames([target.name, follower.name]);
  return { ok: true, following: input.follow, followers };
}
