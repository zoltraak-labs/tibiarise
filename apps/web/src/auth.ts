import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

/**
 * Local-only test login. Exists only when NODE_ENV is "development", so the
 * production build never includes it. It signs in one seeded test account
 * (DEV_LOGIN_EMAIL, default dev.local@example.test) without a password.
 */
const devLoginProviders =
  process.env.NODE_ENV === "development"
    ? [
        Credentials({
          id: "dev-login",
          name: "Dev login",
          credentials: {},
          async authorize() {
            const email =
              process.env.DEV_LOGIN_EMAIL ?? "dev.local@example.test";
            const { prisma } = await import("@/lib/db");
            const user = await prisma.user.findUnique({ where: { email } });
            if (!user) return null;
            return { id: user.id, email: user.email, name: "Dev Local" };
          },
        }),
      ]
    : [];

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    ...devLoginProviders,
  ],
  // No id on session.user on purpose. Without an adapter it would be the
  // Google account id in production but the database id under dev-login, and
  // users may sign in before their User row exists. Server code resolves the
  // database id by email with getSessionUserId() (src/lib/session-user.ts).
});
