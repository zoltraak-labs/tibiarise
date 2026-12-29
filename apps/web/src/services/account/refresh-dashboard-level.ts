import {
  type LevelTarget,
  outsideHighscore,
  prisma,
  recordLevel,
} from "@tibiarise/database";
import { liveLevelDateKey, tibiaDataEndpoint } from "@tibiarise/shared";

// Without a picked character, use the first eligible card in display order,
// even if it is cooling down, so concurrent tabs target the same id.
export async function refreshDashboardLevel(
  userId: string,
  characterId?: string | null,
) {
  try {
    const minutes = Number(process.env.TRACK_VISIT_INTERVAL_MINUTES);
    const interval =
      (Number.isSafeInteger(minutes) && minutes > 0 ? minutes : 30) * 60_000;
    const now = new Date();
    const key = liveLevelDateKey(now);
    // PostgreSQL rechecks the cutoff after waiting for a concurrent UPDATE.
    // Commit before HTTP so even timeouts consume the interval.
    const [target] = await prisma.$queryRaw<LevelTarget[]>`
      UPDATE "Character" t
      SET "levelVisitAttemptAt" = ${now}
      WHERE t.id = (
        SELECT c.id
        FROM "Character" c
        WHERE c."userId" = ${userId}
          AND ${outsideHighscore(key)}
          AND (${characterId ?? null}::text IS NULL OR c.id = ${characterId ?? null})
        ORDER BY c."updatedAt" DESC, c.id
        LIMIT 1
      )
        AND t.verified
        AND t."userId" = ${userId}
        AND (
          t."levelVisitAttemptAt" IS NULL
          OR t."levelVisitAttemptAt" <= ${new Date(+now - interval)}
        )
      RETURNING t.id, t.name, t.world, t."userId", t."verifiedAt"`;
    if (!target) return;
    const response = await fetch(
      tibiaDataEndpoint.character(target.name, process.env.TIBIA_DATA_API_URL),
      {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) return;
    const current = (await response.json())?.character?.character;
    const observedAt = new Date();
    if (current)
      await recordLevel(
        prisma,
        target,
        current,
        liveLevelDateKey(observedAt),
        observedAt,
        "visit",
      );
  } catch (error) {
    console.error("Dashboard level refresh failed", error);
  }
}
