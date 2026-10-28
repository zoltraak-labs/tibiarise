"use server";

import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { issueLoginCode, normalizeEmail } from "@/lib/login-code";
import { rateLimit } from "@/lib/rate-limit";
import { sanitizeCallbackUrl } from "@/lib/safe-redirect";
import { sendLoginCodeEmail } from "@/lib/send-login-email";
import { EMAIL_LOCALES } from "../../../emails/login-code";

export const signInGoogleAction = async (callbackUrl?: string) => {
  // Authoritative sanitization: only internal relative paths reach signIn,
  // so a forged argument cannot turn login into an open redirect.
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  return await signIn("google", redirectTo ? { redirectTo } : undefined);
};

export const signInDiscordAction = async (callbackUrl?: string) => {
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  return await signIn("discord", redirectTo ? { redirectTo } : undefined);
};

/** Mails a sign-in code. Always reports success so emails can't be probed. */
export const requestLoginCodeAction = async (
  rawEmail: string,
  locale?: string,
): Promise<{ ok: boolean }> => {
  const parsed = z.string().email().safeParse(rawEmail.trim());
  if (!parsed.success) return { ok: false };
  const email = normalizeEmail(parsed.data);

  if (!(await rateLimit(`login-code:${email}`, 3, 10 * 60 * 1000)).allowed) {
    return { ok: false };
  }
  try {
    const emailLocale = EMAIL_LOCALES.find((l) => l === locale) ?? "en";
    await sendLoginCodeEmail(email, await issueLoginCode(email), emailLocale);
    return { ok: true };
  } catch (error) {
    console.error("Failed to send login code:", error);
    return { ok: false };
  }
};

/** Returns false on a wrong/expired code; on success signIn redirects. */
export const verifyLoginCodeAction = async (
  email: string,
  code: string,
  callbackUrl?: string,
): Promise<{ ok: false }> => {
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  if (
    !(await rateLimit(`login-verify:${normalizeEmail(email)}`, 10, 600_000))
      .allowed
  ) {
    return { ok: false };
  }
  try {
    await signIn("email-code", {
      email,
      code,
      ...(redirectTo ? { redirectTo } : {}),
    });
  } catch (error) {
    // Auth.js throws a redirect on success; only a CredentialsSignin is a failure.
    if (error instanceof Error && error.name.includes("CredentialsSignin")) {
      return { ok: false };
    }
    throw error;
  }
  return { ok: false };
};

export const signOutAction = async () => {
  return await signOut();
};
