import type { AnalyticsEvents, LoginMethod } from "@/lib/analytics";

const LOCALES = ["en", "pt", "es", "pl"] as const;

/** The site locale from the first path segment, "en" when it is not one. */
export function knownLocale(segment: string | undefined): string {
  return (LOCALES as readonly string[]).includes(segment ?? "")
    ? (segment as string)
    : "en";
}

type LoginEvent =
  | { name: "login_completed"; properties: AnalyticsEvents["login_completed"] }
  | {
      name: "signup_completed";
      properties: AnalyticsEvents["signup_completed"];
    };

/**
 * What to send once the session shows up after a sign-in. Nothing without a
 * remembered method: that is a returning session, not a sign-in. The sign-in
 * that created the account also sends signup_completed.
 */
export function loginEvents(input: {
  method: LoginMethod | null;
  newAccount: boolean;
  locale: string;
}): LoginEvent[] {
  const { method, newAccount, locale } = input;
  if (!method) return [];
  const events: LoginEvent[] = [
    { name: "login_completed", properties: { method } },
  ];
  if (newAccount) {
    events.push({ name: "signup_completed", properties: { method, locale } });
  }
  return events;
}
