import { after } from "next/server";
import {
  type AnalyticsClient,
  createServerAnalytics,
  type ServerEventName,
  type ServerEvents,
  type UserRef,
} from "@/domains/analytics/server-events";
import { analyticsId } from "@/lib/analytics-traits";
import { prisma } from "@/lib/db";

let client: AnalyticsClient | null | undefined;

/**
 * Sends events straight to PostHog's capture endpoint with fetch: the whole
 * need is one POST per event, so no SDK is added to the server bundle.
 */
function getClient(): AnalyticsClient | null {
  if (client !== undefined) return client;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) {
    client = null;
    return client;
  }
  // The real host: the /ingest rewrite exists only for browsers.
  const host = (
    process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"
  ).replace(/\/$/, "");
  const pending: Promise<void>[] = [];
  client = {
    capture: ({ distinctId, event, properties }) => {
      pending.push(
        fetch(`${host}/i/v0/e/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: key,
            distinct_id: distinctId,
            event,
            properties: { ...properties, $geoip_disable: true },
            timestamp: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        }).then(
          () => undefined,
          (error) => console.error("PostHog server capture failed", error),
        ),
      );
    },
    flush: async () => {
      await Promise.all(pending.splice(0));
    },
  };
  return client;
}

const capture = createServerAnalytics({
  get client() {
    return getClient();
  },
  findUser: (who) =>
    prisma.user.findUnique({
      where: "userId" in who ? { id: who.userId } : { email: who.email },
      select: { email: true, analyticsConsent: true },
    }),
  idFor: async (email) => {
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
    return secret ? analyticsId(email, secret) : null;
  },
});

/**
 * Sends a server-side product event after the response, so it never slows a
 * request down and a PostHog outage never breaks one. Does nothing without
 * the person's analytics consent. Safe to call from route handlers and
 * server actions.
 */
export function trackServer<E extends ServerEventName>(
  who: string | UserRef,
  event: E,
  properties: ServerEvents[E],
): void {
  const ref: UserRef = typeof who === "string" ? { userId: who } : who;
  const send = () =>
    capture(ref, event, properties).then(
      () => undefined,
      (error) => console.error(`Server event ${event} failed`, error),
    );
  try {
    after(send);
  } catch {
    // Outside a request (a script, a test): send without waiting.
    void send();
  }
}

export type TrackServer = typeof trackServer;
