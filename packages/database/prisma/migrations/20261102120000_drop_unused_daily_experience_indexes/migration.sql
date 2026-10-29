-- No query filters or sorts DailyExperience by createdAt. Rankings moved to
-- (world, dateKey) and history reads use (characterId, date DESC).
DROP INDEX IF EXISTS "DailyExperience_characterId_createdAt_idx";
DROP INDEX IF EXISTS "DailyExperience_world_createdAt_idx";

-- Every characterId lookup, the foreign key included, is covered by the
-- composites that start with characterId.
DROP INDEX IF EXISTS "DailyExperience_characterId_idx";
