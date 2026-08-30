"use server";

import { signIn, signOut } from "@/auth";
import { sanitizeCallbackUrl } from "@/lib/safe-redirect";

export const signInGoogleAction = async (callbackUrl?: string) => {
  // Authoritative sanitization: only internal relative paths reach signIn,
  // so a forged argument cannot turn login into an open redirect.
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  return await signIn("google", redirectTo ? { redirectTo } : undefined);
};

export const signOutAction = async () => {
  return await signOut();
};
