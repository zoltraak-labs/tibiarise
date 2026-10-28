import { auth } from "@/auth";
import { prisma } from "@/lib/db";

/**
 * The signed-in user's database id, or null when signed out.
 *
 * The session carries no database id (see src/auth.ts): email is the
 * identity the session and the database share, so resolve the user by it.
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
