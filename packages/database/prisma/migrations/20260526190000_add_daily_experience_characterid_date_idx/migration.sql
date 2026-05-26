-- Add composite index on (characterId, date DESC) for paginated character XP history queries
-- This covers: WHERE characterId = ? ORDER BY date DESC SKIP/TAKE

CREATE INDEX IF NOT EXISTS "DailyExperience_characterId_date_idx"
ON "DailyExperience"("characterId", "date" DESC);
