-- Add xpGained and world columns to DailyExperience for leaderboard performance

ALTER TABLE "DailyExperience" ADD COLUMN "xpGained" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "DailyExperience" ADD COLUMN "world" TEXT NOT NULL DEFAULT '';

-- Backfill world from Character table
UPDATE "DailyExperience" de
SET world = c.world
FROM "Character" c
WHERE de."characterId" = c.id;

-- Backfill xpGained using LAG: delta between consecutive snapshots per character
-- First record per character gets 0 (no baseline)
WITH ranked AS (
  SELECT
    id,
    GREATEST(
      value - LAG(value, 1, value) OVER (
        PARTITION BY "characterId"
        ORDER BY "createdAt"
      ),
      0
    ) AS gained
  FROM "DailyExperience"
)
UPDATE "DailyExperience" de
SET "xpGained" = r.gained
FROM ranked r
WHERE de.id = r.id;

-- Partial index: only rows with actual XP gains, ordered for leaderboard queries
CREATE INDEX "DailyExperience_world_createdAt_idx"
ON "DailyExperience"("world", "createdAt")
WHERE "xpGained" > 0;
