export const ANALYTICS_CONSENT_COOKIE = "tibiarise-consent";

export function hasAnalyticsConsent(value: unknown): boolean {
  if (typeof value !== "string" || value.length === 0) return false;

  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as {
      analytics?: unknown;
    };
    return parsed.analytics === true;
  } catch {
    return false;
  }
}

export function hasAnalyticsConsentFromCookieHeader(
  cookieHeader: string | undefined,
): boolean {
  const cookie = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ANALYTICS_CONSENT_COOKIE}=`));

  return hasAnalyticsConsent(
    cookie?.slice(ANALYTICS_CONSENT_COOKIE.length + 1),
  );
}

/**
 * The visitor's saved choice: true (accepted), false (declined) or null while
 * the banner is still waiting for an answer.
 */
export function readConsentDecision(value: unknown): boolean | null {
  if (typeof value !== "string" || value.length === 0) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as {
      analytics?: unknown;
    };
    return typeof parsed.analytics === "boolean" ? parsed.analytics : null;
  } catch {
    return null;
  }
}
