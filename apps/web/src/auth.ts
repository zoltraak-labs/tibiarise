import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/auth.config";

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

/** Passwordless login: the 6-digit code mailed by requestLoginCodeAction. */
const emailCodeProvider = Credentials({
  id: "email-code",
  name: "Email code",
  credentials: { email: {}, code: {} },
  async authorize(credentials) {
    const parsed = z
      .object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/) })
      .safeParse(credentials);
    if (!parsed.success) return null;

    const { consumeLoginCode, normalizeEmail } = await import(
      "@/lib/login-code"
    );
    const email = normalizeEmail(parsed.data.email);
    if (!(await consumeLoginCode(email, parsed.data.code))) return null;
    return { id: email, email };
  },
});

// No id on session.user on purpose. Without an adapter it would be the
// provider's account id (or the email, for email-code) in production but the
// database id under dev-login, and users may sign in before their User row
// exists. Server code resolves the database id by email with
// getSessionUserId() (src/lib/session-user.ts).
export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [...authConfig.providers, emailCodeProvider, ...devLoginProviders],
  callbacks: {
    ...authConfig.callbacks,
    // Runs once per sign-in, on the server, before any page can upsert the
    // User row, so "no row yet" reliably means the account is being created.
    // Only the boolean reaches the client (signup_completed analytics).
    async jwt({ token, trigger, user }) {
      if (trigger === "signIn" && user?.email) {
        const { prisma } = await import("@/lib/db");
        const existing = await prisma.user.findUnique({
          where: { email: user.email },
          select: { id: true },
        });
        token.newAccount = !existing;
      }
      return token;
    },
    session({ session, token }) {
      session.newAccount = token.newAccount === true;
      return session;
    },
  },
});

declare module "next-auth" {
  interface Session {
    /** True for the whole session that created the account. */
    newAccount?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    newAccount?: boolean;
  }
}
