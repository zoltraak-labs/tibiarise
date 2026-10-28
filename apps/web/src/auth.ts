import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { z } from "zod";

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

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Discord({
      clientId: process.env.AUTH_DISCORD_ID,
      clientSecret: process.env.AUTH_DISCORD_SECRET,
    }),
    emailCodeProvider,
    ...devLoginProviders,
  ],
  callbacks: {
    signIn({ account, profile }) {
      // Identity is the email, so only accept provider emails that are verified.
      if (account?.provider === "discord") {
        return profile?.verified === true && Boolean(profile.email);
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      return session;
    },
  },
});
