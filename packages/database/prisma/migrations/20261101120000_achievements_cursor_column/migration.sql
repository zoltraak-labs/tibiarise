-- The first version of 20261029120000_achievements_v2 reached some databases
-- without this column. IF NOT EXISTS makes this a no-op where it is already there.
ALTER TABLE "Character" ADD COLUMN IF NOT EXISTS "achievementsCursor" TEXT;
