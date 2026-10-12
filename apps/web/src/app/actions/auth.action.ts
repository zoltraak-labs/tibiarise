"use server";

import { signIn, signOut } from "@/auth";
import { sanitizeCallbackUrl } from "@/lib/safe-redirect";

// Returns the provider URL instead of redirecting: a server action redirect
// rejects the client promise with NEXT_REDIRECT, which surfaces as an
// unhandled rejection when the action is called from a click handler.
export const signInGoogleAction = async (
  callbackUrl?: string,
): Promise<string> => {
  // Authoritative sanitization: only internal relative paths reach signIn,
  // so a forged argument cannot turn login into an open redirect.
  const redirectTo = sanitizeCallbackUrl(callbackUrl);
  return await signIn("google", {
    redirect: false,
    ...(redirectTo ? { redirectTo } : {}),
  });
};

export const signOutAction = async () => {
  return await signOut();
};
