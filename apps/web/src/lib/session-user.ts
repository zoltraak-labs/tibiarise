import { auth } from "@/auth";
import { prisma } from "@/lib/db";

/**
 * The signed-in user's database id, or null when signed out.
 *
 * session.user.id carries the OAuth provider id (no adapter is configured),
 * so it never matches Character.userId or OverlayConfig.userId. Email is the
 * identity both sides share, so resolve the local user through it.
 */
export async function getSessionUserId(): Promise<string | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  return user?.id ?? null;
}
