/**
 * Product events the server sends to PostHog, for use the browser cannot see:
 * the Companion app, the OBS overlay and writes made through APIs. Only for
 * accounts whose analytics choice is "accepted" (User.analyticsConsent), under
 * the same id as the browser (see lib/analytics-traits.ts), so one person is
 * one person everywhere. No event carries a name, email or token.
 */
export type ServerEvents = {
  verification_started: { surface: "dashboard" };
  verification_failed: { surface: "dashboard"; reason: string };
  party_joined: { surface: "dashboard"; member_count: number };
  party_drop_added: { surface: "dashboard"; currency: string };
  /** A hunt saved by the site or the Companion, alone or into a party. */
  hunt_logged: {
    surface: "dashboard" | "companion";
    source: "site" | "companion";
    context: "solo" | "party";
  };
  /** The first real event a paired Companion sent (history imports excluded). */
  companion_first_event: {
    surface: "companion";
    app_version: string | null;
    hours_since_pairing: number | null;
  };
  /** First batch of real events of the day from the Companion. */
  companion_active_day: {
    surface: "companion";
    app_version: string | null;
    events_count: number;
    event_types: string[];
  };
  /** First load of the day of a saved overlay in OBS. */
  overlay_active_day: { surface: "overlay"; alerts_enabled: boolean };
};

export type ServerEventName = keyof ServerEvents;

export type AnalyticsClient = {
  capture: (message: {
    distinctId: string;
    event: string;
    properties: Record<string, unknown>;
    disableGeoip?: boolean;
  }) => void;
  flush: () => Promise<void>;
};

/** Who an event is about: an account id, or the email a session carries. */
export type UserRef = { userId: string } | { email: string };

export type ServerAnalyticsDependencies = {
  /** Null when PostHog is not configured: every call then does nothing. */
  client: AnalyticsClient | null;
  findUser: (
    who: UserRef,
  ) => Promise<{ email: string; analyticsConsent: boolean | null } | null>;
  /** The PostHog id of an email, or null when it cannot be derived. */
  idFor: (email: string) => Promise<string | null>;
};

/** Builds the sender. Resolves to whether an event was handed to PostHog. */
export function createServerAnalytics({
  client,
  findUser,
  idFor,
}: ServerAnalyticsDependencies) {
  return async function capture<E extends ServerEventName>(
    who: UserRef,
    event: E,
    properties: ServerEvents[E],
  ): Promise<boolean> {
    if (!client) return false;
    const user = await findUser(who);
    // Unknown and declined are the same: nothing is sent without a yes.
    if (!user || user.analyticsConsent !== true) return false;
    const distinctId = await idFor(user.email);
    if (!distinctId) return false;
    client.capture({
      distinctId,
      event,
      properties: { ...properties, origin: "server" },
      disableGeoip: true,
    });
    await client.flush();
    return true;
  };
}
