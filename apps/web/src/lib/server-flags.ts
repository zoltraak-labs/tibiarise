import { PostHog } from "posthog-node";

/**
 * Feature flags read on the server, for clients that do not run posthog-js
 * (the companion). A flag is off unless PostHog says it is on: no key, a
 * flag that does not exist, a slow answer and an error all mean off.
 */

/** Party Live in the companion: the page, the heartbeat and the overlay. */
export const PARTY_LIVE_FLAG = "companion-party-live";

/** A flag must never hold the request that asks for it. */
const TIMEOUT_MS = 1_500;

export type FlagClient = {
  evaluateFlags: (
    distinctId: string,
    options: {
      flagKeys: string[];
      disableGeoip: boolean;
      personProperties?: Record<string, string>;
    },
  ) => Promise<{
    isEnabled: (
      key: string,
      options: { sendFeatureFlagEvents: boolean },
    ) => boolean;
  }>;
};

let shared: FlagClient | null | undefined;

function sharedClient(): FlagClient | null {
  if (shared === undefined) {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    shared = key
      ? new PostHog(key, {
          host:
            process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
          featureFlagsRequestTimeoutMs: TIMEOUT_MS,
        })
      : null;
  }
  return shared;
}

/**
 * Whether a flag is on for someone. `distinctId` is the analytics id, never
 * the email. It sends no event, so it does not depend on analytics consent.
 * `personProperties` are what release conditions can target; PostHog uses them
 * for this evaluation only.
 */
export async function isServerFlagOn(
  flag: string,
  distinctId: string,
  client: FlagClient | null = sharedClient(),
  personProperties?: Record<string, string>,
): Promise<boolean> {
  if (!client) return false;
  try {
    const flags = await client.evaluateFlags(distinctId, {
      flagKeys: [flag],
      disableGeoip: true,
      ...(personProperties && { personProperties }),
    });
    return flags.isEnabled(flag, { sendFeatureFlagEvents: false }) === true;
  } catch {
    return false;
  }
}
