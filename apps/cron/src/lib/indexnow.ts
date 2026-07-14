import {
  canonicalCharacterUrls,
  getIndexNowConfig,
  submitIndexNowUrls,
} from "@tibiarise/shared";

export async function notifyCanonicalCharacters(
  names: string[],
): Promise<void> {
  const config = getIndexNowConfig(process.env);
  await submitIndexNowUrls({
    config,
    logger: (context) => {
      console.warn(JSON.stringify({ service: "cron", ...context }));
    },
    urls: names.flatMap((name) =>
      canonicalCharacterUrls(name, config?.siteUrl),
    ),
  });
}
