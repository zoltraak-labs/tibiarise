import type { PrismaClient } from "@tibiarise/database";

/** Product surfaces whose use is counted once per account and day. */
export type ActiveSurface = "companion" | "overlay";

/** The UTC calendar day of `now`, as the midnight a `@db.Date` column keeps. */
export function utcDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

/**
 * Notes that the account used the surface today. Returns true only for the
 * first call of the day, which is the moment worth reporting; later calls hit
 * the primary key and change nothing, so they are cheap to repeat.
 */
export async function recordActiveDay(
  db: Pick<PrismaClient, "productActiveDay">,
  userId: string,
  surface: ActiveSurface,
  now: Date = new Date(),
): Promise<boolean> {
  const { count } = await db.productActiveDay.createMany({
    data: [{ userId, surface, day: utcDay(now) }],
    skipDuplicates: true,
  });
  return count > 0;
}
