import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import type { SocialViewer } from "./types";

/**
 * The signed-in user and the characters they own. `active` is the character
 * that follows: the one picked in the social settings while it is still
 * theirs, otherwise their first character by level.
 */
export async function getSocialViewer(): Promise<SocialViewer | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      followAsCharacterId: true,
      characters: {
        orderBy: { level: "desc" },
        select: { id: true, name: true, vocation: true },
      },
    },
  });
  if (!user) return null;
  const active =
    user.characters.find((c) => c.id === user.followAsCharacterId) ??
    user.characters[0] ??
    null;
  return { userId: user.id, characters: user.characters, active };
}
