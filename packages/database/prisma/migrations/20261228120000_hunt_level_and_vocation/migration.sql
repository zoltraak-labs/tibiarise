-- Level and vocation the character had when the hunt happened, so hunts can
-- be compared within a level range later. Null when neither is known.

-- AlterTable
ALTER TABLE "ProfitEntry"
  ADD COLUMN "characterLevel" INTEGER,
  ADD COLUMN "characterVocation" TEXT;
