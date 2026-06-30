-- AlterTable
ALTER TABLE "DailyExperience" ADD COLUMN "dateKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "DailyExperience_characterId_dateKey_key" ON "DailyExperience"("characterId", "dateKey");
