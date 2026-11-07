-- Precomputed world rankings plus an index for the home "highest level".
--
-- Safe on a populated database: two new empty tables and one index build on
-- "Character" (tens of thousands of rows, a few ms; it blocks writes to
-- Character only while it builds). No existing table is rewritten.

-- CreateTable
CREATE TABLE "WorldRanking" (
    "id" TEXT NOT NULL,
    "world" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "characterId" TEXT NOT NULL,
    "characterName" TEXT NOT NULL,
    "vocation" TEXT,
    "level" INTEGER NOT NULL,
    "experienceGained" BIGINT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorldRanking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorldRankingRun" (
    "world" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "toKey" TEXT NOT NULL,
    "sourceUpdatedAt" TIMESTAMP(3),
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorldRankingRun_pkey" PRIMARY KEY ("world","period")
);

-- CreateIndex
CREATE INDEX "WorldRanking_characterId_idx" ON "WorldRanking"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "WorldRanking_world_period_rank_key" ON "WorldRanking"("world", "period", "rank");

-- CreateIndex
CREATE INDEX "Character_level_idx" ON "Character"("level" DESC);
