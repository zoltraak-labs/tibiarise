-- Social layer: follows between characters, social profile settings and the
-- chosen profile frame.

-- AlterTable
ALTER TABLE "Character"
  ADD COLUMN "hiddenFromOwnerList" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showSocialLinks" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "User"
  ADD COLUMN "profileFrame" TEXT,
  ADD COLUMN "followAsCharacterId" TEXT,
  ADD COLUMN "socialLinks" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "showOtherCharacters" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showFollowing" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showFollowers" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Follow" (
    "id" TEXT NOT NULL,
    "followerCharacterId" TEXT NOT NULL,
    "followedCharacterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Follow_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Follow_no_self_follow" CHECK ("followerCharacterId" <> "followedCharacterId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Follow_followerCharacterId_followedCharacterId_key" ON "Follow"("followerCharacterId", "followedCharacterId");

-- CreateIndex
CREATE INDEX "Follow_followedCharacterId_createdAt_idx" ON "Follow"("followedCharacterId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Follow_followerCharacterId_createdAt_idx" ON "Follow"("followerCharacterId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_followerCharacterId_fkey" FOREIGN KEY ("followerCharacterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_followedCharacterId_fkey" FOREIGN KEY ("followedCharacterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
