-- Party Live: the companion app reports whether Tibia is open and which
-- character is logged in, so party members can see who is connected.
--
-- Safe on a populated database: two nullable columns, no default, no
-- rewrite of existing rows.

-- AlterTable
ALTER TABLE "CompanionDevice" ADD COLUMN "presenceAt" TIMESTAMP(3),
ADD COLUMN "presenceCharacter" TEXT;
