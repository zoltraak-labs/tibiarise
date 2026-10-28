-- AlterTable
ALTER TABLE "Character" ADD COLUMN "previousOwnerId" TEXT,
ADD COLUMN "renameCheckedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Character_formerNames_idx" ON "Character" USING GIN ("formerNames");
