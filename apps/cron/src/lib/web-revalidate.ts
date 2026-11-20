/**
 * Tells the web app which character profiles changed so it expires their
 * cached pages. Profiles are cached for a day, so without this a seed update
 * would show up only on the next daily regeneration.
 *
 * Needs WEB_REVALIDATE_URL (for example http://web:3000/api/revalidate/characters)
 * and REVALIDATE_SECRET. Without them it does nothing, so local runs work.
 */

export const REVALIDATE_BATCH_SIZE = 500;

export function revalidateBatches(names: Iterable<string>): string[][] {
  const unique = [
    ...new Set(
      [...names].map((name) => name.trim()).filter((name) => name.length > 0),
    ),
  ];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += REVALIDATE_BATCH_SIZE) {
    batches.push(unique.slice(i, i + REVALIDATE_BATCH_SIZE));
  }
  return batches;
}

export async function revalidateWebCharacters(
  names: Iterable<string>,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const url = env.WEB_REVALIDATE_URL;
  const secret = env.REVALIDATE_SECRET;
  if (!url || !secret) return;

  for (const batch of revalidateBatches(names)) {
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ names: batch }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.warn(
          JSON.stringify({
            service: "cron",
            event: "web_revalidate_failed",
            status: response.status,
            names: batch.length,
          }),
        );
      }
    } catch (error) {
      // A failed expiry only delays fresh data until the daily revalidate.
      console.warn(
        JSON.stringify({
          service: "cron",
          event: "web_revalidate_failed",
          error: error instanceof Error ? error.message : String(error),
          names: batch.length,
        }),
      );
    }
  }
}
