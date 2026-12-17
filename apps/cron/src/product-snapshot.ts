import { prisma } from "@tibiarise/database";
import "dotenv/config";
import type { CronPostHog, JobResult } from "./lib/runner";

const DAY_MS = 86_400_000;

/**
 * Product totals for one day: how many accounts, how many use each surface,
 * how many hunts were logged and where from. Counts only, no person in them,
 * read straight from the database, so they include people who declined
 * cookies and show the real size of each area.
 */
export type ProductSnapshot = Record<string, number>;

export async function collectProductSnapshot(
  now: Date = new Date(),
): Promise<ProductSnapshot> {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const day = (days: number) =>
    new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
        (days - 1) * DAY_MS,
    );
  const activeUsers = async (surface: string, days: number) => {
    const rows = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(DISTINCT "userId")::int AS n
      FROM "ProductActiveDay"
      WHERE surface = ${surface} AND day >= ${day(days)}`;
    return rows[0]?.n ?? 0;
  };

  const [
    usersTotal,
    usersNew1d,
    usersNew7d,
    usersConsented,
    charactersVerified,
    devicesPaired,
    devicesSeen1d,
    devicesSeen7d,
    devicesSeen30d,
    overlaysTotal,
    overlaysSeen7d,
    partiesActive,
    partiesMulti,
    huntsSite,
    huntsCompanion,
    partyHuntsSite,
    partyHuntsCompanion,
    companionUsers7d,
    companionUsers30d,
    overlayUsers7d,
    overlayUsers30d,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: ago(1) } } }),
    prisma.user.count({ where: { createdAt: { gte: ago(7) } } }),
    prisma.user.count({ where: { analyticsConsent: true } }),
    prisma.character.count({ where: { verified: true } }),
    prisma.companionDevice.count({ where: { status: "PAIRED" } }),
    prisma.companionDevice.count({
      where: { status: "PAIRED", lastSeenAt: { gte: ago(1) } },
    }),
    prisma.companionDevice.count({
      where: { status: "PAIRED", lastSeenAt: { gte: ago(7) } },
    }),
    prisma.companionDevice.count({
      where: { status: "PAIRED", lastSeenAt: { gte: ago(30) } },
    }),
    prisma.overlayConfig.count(),
    prisma.overlayConfig.count({ where: { lastSeenAt: { gte: ago(7) } } }),
    prisma.party.count({ where: { isActive: true } }),
    prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT "partyId" FROM "PartyMember" GROUP BY "partyId" HAVING count(*) >= 2
      ) multi`.then((rows) => rows[0]?.n ?? 0),
    prisma.profitEntry.count({
      where: { sessionKey: null, createdAt: { gte: ago(1) } },
    }),
    prisma.profitEntry.count({
      where: { sessionKey: { not: null }, createdAt: { gte: ago(1) } },
    }),
    prisma.huntSession.count({
      where: { sessionKey: null, createdAt: { gte: ago(1) } },
    }),
    prisma.huntSession.count({
      where: { sessionKey: { not: null }, createdAt: { gte: ago(1) } },
    }),
    activeUsers("companion", 7),
    activeUsers("companion", 30),
    activeUsers("overlay", 7),
    activeUsers("overlay", 30),
  ]);

  return {
    users_total: usersTotal,
    users_new_1d: usersNew1d,
    users_new_7d: usersNew7d,
    users_analytics_consented: usersConsented,
    characters_verified: charactersVerified,
    companion_devices_paired: devicesPaired,
    companion_devices_seen_1d: devicesSeen1d,
    companion_devices_seen_7d: devicesSeen7d,
    companion_devices_seen_30d: devicesSeen30d,
    companion_users_active_7d: companionUsers7d,
    companion_users_active_30d: companionUsers30d,
    overlays_total: overlaysTotal,
    overlays_on_air_7d: overlaysSeen7d,
    overlay_users_active_7d: overlayUsers7d,
    overlay_users_active_30d: overlayUsers30d,
    parties_active: partiesActive,
    parties_with_2plus_members: partiesMulti,
    hunts_1d_site_solo: huntsSite,
    hunts_1d_companion_solo: huntsCompanion,
    hunts_1d_site_party: partyHuntsSite,
    hunts_1d_companion_party: partyHuntsCompanion,
  };
}

/** Reports the day's totals to PostHog under the cron's fixed id, no person. */
export async function runProductSnapshot(
  posthog: CronPostHog | undefined,
  collect: () => Promise<ProductSnapshot> = collectProductSnapshot,
): Promise<JobResult> {
  const snapshot = await collect();
  if (!posthog) {
    return {
      success: true,
      message: "PostHog is not configured: snapshot collected, not sent",
      snapshot,
    };
  }
  posthog.capture("product_daily_snapshot", {
    ...snapshot,
    $process_person_profile: false,
  });
  return { success: true, message: "Product snapshot sent", snapshot };
}
