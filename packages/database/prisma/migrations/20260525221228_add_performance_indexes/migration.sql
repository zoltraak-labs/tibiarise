-- Add performance indexes for Character, ProfitEntry, and DailyExperience

-- Character: index on world (leaderboard queries) and userId (user's characters lookup)
CREATE INDEX IF NOT EXISTS "Character_world_idx" ON "Character"("world");
CREATE INDEX IF NOT EXISTS "Character_userId_idx" ON "Character"("userId");

-- ProfitEntry: index on characterId (fetching profits for a character) and createdAt (time-range queries)
CREATE INDEX IF NOT EXISTS "ProfitEntry_characterId_idx" ON "ProfitEntry"("characterId");
CREATE INDEX IF NOT EXISTS "ProfitEntry_createdAt_idx" ON "ProfitEntry"("createdAt");

-- DailyExperience: index on characterId (single-character XP history), composite (characterId, createdAt) for date-ranged queries, and date (cross-character daily lookups)
CREATE INDEX IF NOT EXISTS "DailyExperience_characterId_idx" ON "DailyExperience"("characterId");
CREATE INDEX IF NOT EXISTS "DailyExperience_characterId_createdAt_idx" ON "DailyExperience"("characterId", "createdAt");
CREATE INDEX IF NOT EXISTS "DailyExperience_date_idx" ON "DailyExperience"("date");
