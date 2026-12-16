import { PostHog } from "posthog-node";
import type { CronPostHog } from "./runner";

const apiKey = process.env.POSTHOG_API_KEY;

export const posthog: CronPostHog | undefined = apiKey
  ? (() => {
      const client = new PostHog(apiKey, {
        host: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
        flushAt: 1,
        flushInterval: 0,
        disableGeoip: true,
      });

      // posthog-node 6 resolves flush() even when delivery fails. Those
      // failures arrive on "error" as a CaptureError.
      client.on("error", (error) => {
        console.error("PostHog capture failed", error);
      });

      return {
        capture: (event, properties) =>
          client.capture({
            distinctId: "tibiarise-cron",
            event,
            properties,
          }),
        captureException: (error, properties) =>
          client.captureException(error, {
            distinctId: "tibiarise-cron",
            properties,
          }),
        flush: () => client.flush(),
      };
    })()
  : undefined;
