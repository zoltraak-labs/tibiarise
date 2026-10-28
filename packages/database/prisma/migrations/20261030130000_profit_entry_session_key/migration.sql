-- AlterTable
ALTER TABLE "ProfitEntry" ADD COLUMN     "sessionKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ProfitEntry_characterId_sessionKey_key" ON "ProfitEntry"("characterId", "sessionKey");
