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
      console.warn(JSON.stringify({ service: "web", ...context }));
    },
    urls: characterLifecycleUrls(change, config?.siteUrl),
  });
}
