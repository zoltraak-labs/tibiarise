import { signInGoogleAction } from "@/app/actions/auth.action";
import { getLoginCallbackUrl } from "@/lib/safe-redirect";

export async function signInWithGoogle() {
  const url = await signInGoogleAction(getLoginCallbackUrl());
  window.location.assign(url);
}
