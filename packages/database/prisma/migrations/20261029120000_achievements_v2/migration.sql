-- AlterTable
ALTER TABLE "Character" ADD COLUMN "activeDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "bestStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "trackedDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "frameTier" TEXT,
ADD COLUMN "achievementsCursor" TEXT,
ADD COLUMN "featuredAchievements" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "ProfitEntry" ADD COLUMN "xpGained" BIGINT;

-- CreateTable
CREATE TABLE "CharacterAchievement" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "badgeId" TEXT NOT NULL,
    "tier" TEXT NOT NULL DEFAULT 'none',
    "bestValue" DECIMAL(30,4) NOT NULL DEFAULT 0,
    "bestAt" TIMESTAMP(3),
    "percentile" DOUBLE PRECISION,
    "cohortSize" INTEGER,
    "unlockedAt" TIMESTAMP(3),
    "meta" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "World" (
    "name" TEXT NOT NULL,
    "pvpType" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "World_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "AchievementRarity" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "characters" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "percent" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AchievementRarity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CharacterAchievement_characterId_badgeId_key" ON "CharacterAchievement"("characterId", "badgeId");

-- CreateIndex
CREATE INDEX "CharacterAchievement_badgeId_tier_idx" ON "CharacterAchievement"("badgeId", "tier");

-- CreateIndex
CREATE INDEX "CharacterAchievement_badgeId_bestValue_idx" ON "CharacterAchievement"("badgeId", "bestValue");

-- CreateIndex
CREATE UNIQUE INDEX "AchievementRarity_kind_key_tier_key" ON "AchievementRarity"("kind", "key", "tier");

-- AddForeignKey
ALTER TABLE "CharacterAchievement" ADD CONSTRAINT "CharacterAchievement_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
