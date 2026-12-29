import { analyticsId } from "@/lib/analytics-traits";
import { isServerFlagOn } from "@/lib/server-flags";

export const PERSONAL_DASHBOARD_FLAG = "personal-dashboard";

/**
 * The new overview, behind a PostHog flag. Release conditions can target
 * `user_id`, since PostHog never gets the email. PERSONAL_DASHBOARD=1 turns it
 * on for everyone (local runs and self-hosts without PostHog).
 */
export async function isPersonalDashboardOn(
  email: string,
  userId: string | null | undefined,
): Promise<boolean> {
  if (process.env.PERSONAL_DASHBOARD === "1") return true;
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) return false;
  return isServerFlagOn(
    PERSONAL_DASHBOARD_FLAG,
    await analyticsId(email, secret),
    undefined,
    userId ? { user_id: userId } : undefined,
  );
}
