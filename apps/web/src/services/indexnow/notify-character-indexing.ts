import * as Sentry from "@sentry/nextjs";
import {
  type CharacterIndexChange,
  characterLifecycleUrls,
  getIndexNowConfig,
  submitIndexNowUrls,
} from "@tibiarise/shared";

export async function notifyCharacterIndexing(
  change: CharacterIndexChange,
): Promise<void> {
  const config = getIndexNowConfig(process.env);
  await submitIndexNowUrls({
    config,
    logger: (context) => {
      const level = context.event === "indexnow.failed" ? "error" : "warning";
      Sentry.captureMessage(context.event, { level, extra: context });
      console.warn(JSON.stringify({ service: "web", ...context }));
    },
    urls: characterLifecycleUrls(change, config?.siteUrl),
  });
}
