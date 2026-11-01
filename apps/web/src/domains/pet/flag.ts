/**
 * Riselings sit behind RISELINGS_ENABLED, read on the server. It gates the
 * pages, the routes and the cron job. Off, nothing changes for the user.
 */
export function isRiselingsEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const value = env.RISELINGS_ENABLED?.trim().toLowerCase();
  return value === "1" || value === "true";
}
