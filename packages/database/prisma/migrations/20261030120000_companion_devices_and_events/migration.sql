-- CreateEnum
CREATE TYPE "CompanionDeviceStatus" AS ENUM ('PENDING', 'PAIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "CharacterEventType" AS ENUM ('ACHIEVEMENT', 'BESTIARY_UNLOCKED', 'BESTIARY_COMPLETED', 'BOSS_DEFEATED', 'LEVEL_UP', 'SKILL_UP', 'DEATH_PVE', 'DEATH_PVP', 'TREASURE_FOUND');

-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "timelineHiddenTypes" "CharacterEventType"[] DEFAULT ARRAY['DEATH_PVE', 'DEATH_PVP']::"CharacterEventType"[];

-- AlterTable
ALTER TABLE "HuntSession" ADD COLUMN     "sessionKey" TEXT;

-- AlterTable
ALTER TABLE "OverlayConfig" ADD COLUMN     "alertTypes" "CharacterEventType"[] DEFAULT ARRAY['LEVEL_UP', 'ACHIEVEMENT', 'BOSS_DEFEATED', 'BESTIARY_COMPLETED']::"CharacterEventType"[],
ADD COLUMN     "alertsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "CompanionDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "status" "CompanionDeviceStatus" NOT NULL DEFAULT 'PENDING',
    "pairingCodeHash" TEXT,
    "pairingExpires" TIMESTAMP(3),
    "claimSecretHash" TEXT,
    "tokenHash" TEXT,
    "appVersion" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "CompanionDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterEvent" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "deviceId" TEXT,
    "type" "CharacterEventType" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT,
    "backfill" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CharacterEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompanionDevice_pairingCodeHash_key" ON "CompanionDevice"("pairingCodeHash");

-- CreateIndex
CREATE UNIQUE INDEX "CompanionDevice_tokenHash_key" ON "CompanionDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "CompanionDevice_userId_idx" ON "CompanionDevice"("userId");

-- CreateIndex
CREATE INDEX "CompanionDevice_status_createdAt_idx" ON "CompanionDevice"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CharacterEvent_characterId_occurredAt_idx" ON "CharacterEvent"("characterId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "CharacterEvent_characterId_receivedAt_idx" ON "CharacterEvent"("characterId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterEvent_characterId_occurredAt_type_key" ON "CharacterEvent"("characterId", "occurredAt", "type");

-- CreateIndex
CREATE UNIQUE INDEX "HuntSession_partyId_sessionKey_key" ON "HuntSession"("partyId", "sessionKey");

-- AddForeignKey
ALTER TABLE "CompanionDevice" ADD CONSTRAINT "CompanionDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterEvent" ADD CONSTRAINT "CharacterEvent_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterEvent" ADD CONSTRAINT "CharacterEvent_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "CompanionDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

