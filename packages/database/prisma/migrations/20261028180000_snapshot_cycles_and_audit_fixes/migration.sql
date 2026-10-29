-- Snapshot cycles and fixes from the October 2026 audit.
--
-- Order matters: duplicates are removed before the unique indexes that
-- forbid them, and data backfills run after the columns exist.

-- ─── Boss room tables missing from the migration history ───────────────────
-- BossRoom and BossMechanic were added to the schema without a migration,
-- so production most likely got them through `prisma db push`. Create them
-- only where they are missing, so this migration works on both kinds of
-- database.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RoomStatus') THEN
    CREATE TYPE "RoomStatus" AS ENUM ('IDLE', 'RUNNING', 'PAUSED');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "BossRoom" (
    "id" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "bossId" TEXT,
    "bossName" TEXT NOT NULL,
    "status" "RoomStatus" NOT NULL DEFAULT 'IDLE',
    "hostToken" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "elapsedMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BossRoom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BossMechanic" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "intervalSeconds" INTEGER NOT NULL,
    "voiceAlert" TEXT NOT NULL,
    "preAlertSeconds" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BossMechanic_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BossRoom_inviteCode_key" ON "BossRoom"("inviteCode");
CREATE INDEX IF NOT EXISTS "BossMechanic_roomId_idx" ON "BossMechanic"("roomId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'BossMechanic_roomId_fkey'
  ) THEN
    ALTER TABLE "BossMechanic" ADD CONSTRAINT "BossMechanic_roomId_fkey"
      FOREIGN KEY ("roomId") REFERENCES "BossRoom"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- ─── Data cleanup before new unique indexes ────────────────────────────────

-- PartyMember: one membership per user and per character in a party. Keep
-- the leader row, then the oldest.
DELETE FROM "PartyMember" pm USING (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY "partyId", "userId"
    ORDER BY "isLeader" DESC, "joinedAt" ASC, id ASC
  ) AS rn
  FROM "PartyMember"
) d
WHERE pm.id = d.id AND d.rn > 1;

DELETE FROM "PartyMember" pm USING (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY "partyId", "characterId"
    ORDER BY "isLeader" DESC, "joinedAt" ASC, id ASC
  ) AS rn
  FROM "PartyMember"
) d
WHERE pm.id = d.id AND d.rn > 1;

-- VerifyCharacter: codes become unique. Keep the newest of any duplicate.
DELETE FROM "VerifyCharacter" v USING "VerifyCharacter" w
WHERE v."verificationCode" = w."verificationCode"
  AND (v."createdAt", v.id) < (w."createdAt", w.id);

-- ─── Schema ─────────────────────────────────────────────────────────────────
-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "lapsedOwnerId" TEXT,
ADD COLUMN     "lastTradedFlag" BOOLEAN,
ADD COLUMN     "ownershipCheckedAt" TIMESTAMP(3),
ADD COLUMN     "verificationAccountCreated" TEXT;

-- AlterTable
ALTER TABLE "CharacterImage" ADD COLUMN     "moderatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CharacterImageReport" ADD COLUMN     "reporterHash" TEXT;

-- AlterTable
ALTER TABLE "ProfitEntry" ADD COLUMN     "boostTibiaCoins" INTEGER,
ADD COLUMN     "preyWildcards" INTEGER;

-- AlterTable
ALTER TABLE "DailyExperience" ADD COLUMN     "observedAt" TIMESTAMP(3),
ADD COLUMN     "spanDays" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "streak" INTEGER;

-- AlterTable
ALTER TABLE "BossRoom" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "BossRoomParticipant" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "audio" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BossRoomParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "BossRoomParticipant_tokenHash_key" ON "BossRoomParticipant"("tokenHash");

-- CreateIndex
CREATE INDEX "BossRoomParticipant_roomId_lastSeenAt_idx" ON "BossRoomParticipant"("roomId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "BossRoomParticipant_lastSeenAt_idx" ON "BossRoomParticipant"("lastSeenAt");

-- CreateIndex
CREATE INDEX "RateLimitBucket_windowStart_idx" ON "RateLimitBucket"("windowStart");

-- CreateIndex
CREATE INDEX "CharacterImage_status_idx" ON "CharacterImage"("status");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterImageReport_imageId_reporterHash_key" ON "CharacterImageReport"("imageId", "reporterHash");

-- CreateIndex
CREATE UNIQUE INDEX "VerifyCharacter_verificationCode_key" ON "VerifyCharacter"("verificationCode");

-- CreateIndex
CREATE INDEX "VerifyCharacter_userId_idx" ON "VerifyCharacter"("userId");

-- CreateIndex
CREATE INDEX "VerifyCharacter_expiresAt_idx" ON "VerifyCharacter"("expiresAt");

-- CreateIndex
CREATE INDEX "DailyExperience_world_dateKey_idx" ON "DailyExperience"("world", "dateKey");

-- CreateIndex
CREATE INDEX "DailyExperience_dateKey_xpGained_idx" ON "DailyExperience"("dateKey", "xpGained" DESC);

-- CreateIndex
CREATE INDEX "PartyMember_characterId_idx" ON "PartyMember"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "PartyMember_partyId_userId_key" ON "PartyMember"("partyId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "PartyMember_partyId_characterId_key" ON "PartyMember"("partyId", "characterId");

-- CreateIndex
CREATE INDEX "HuntSession_partyId_huntDate_idx" ON "HuntSession"("partyId", "huntDate");

-- CreateIndex
CREATE INDEX "PartyDrop_partyId_droppedAt_idx" ON "PartyDrop"("partyId", "droppedAt");

-- CreateIndex
CREATE INDEX "BossRoom_updatedAt_idx" ON "BossRoom"("updatedAt");

-- AddForeignKey
ALTER TABLE "BossRoomParticipant" ADD CONSTRAINT "BossRoomParticipant_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "BossRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ─── Data backfills ─────────────────────────────────────────────────────────

-- ProfitEntry: recover the wildcard and boost counts where the stored gold
-- cost divides exactly by the stored Tibia Coin price.
UPDATE "ProfitEntry" SET "preyWildcards" = 0 WHERE "preyCardsUsed" = 0;
UPDATE "ProfitEntry" SET "boostTibiaCoins" = 0 WHERE "boostsValue" = 0;
UPDATE "ProfitEntry"
SET "preyWildcards" = "preyCardsUsed" / ("tibiaCoinValue" * 10)
WHERE "tibiaCoinValue" > 0 AND "preyCardsUsed" > 0
  AND "preyCardsUsed" % ("tibiaCoinValue" * 10) = 0;
UPDATE "ProfitEntry"
SET "boostTibiaCoins" = "boostsValue" / "tibiaCoinValue"
WHERE "tibiaCoinValue" > 0 AND "boostsValue" > 0
  AND "boostsValue" % "tibiaCoinValue" = 0;

-- BossRoom: host tokens reached every companion's browser, so all of them
-- are rotated. Hosts of rooms open during the deploy lose control of them.
-- gen_random_uuid() is built into PostgreSQL 13+.
UPDATE "BossRoom"
SET "hostToken" = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

-- BossMechanic: bring old rows inside the validated limits.
UPDATE "BossMechanic"
SET "intervalSeconds" = LEAST(GREATEST("intervalSeconds", 1), 3600)
WHERE "intervalSeconds" NOT BETWEEN 1 AND 3600;
UPDATE "BossMechanic"
SET "preAlertSeconds" = LEAST(GREATEST("preAlertSeconds", 0), "intervalSeconds" - 1)
WHERE "preAlertSeconds" < 0 OR "preAlertSeconds" >= "intervalSeconds";
