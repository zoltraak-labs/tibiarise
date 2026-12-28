ALTER TABLE "Character"
  ADD COLUMN "levelVisitAttemptAt" TIMESTAMP(3),
  ADD COLUMN "levelCronAttemptAt" TIMESTAMP(3);

CREATE TABLE "DailyCharacterLevel" (
  "id" TEXT PRIMARY KEY,
  "characterId" TEXT NOT NULL REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "dateKey" TEXT NOT NULL,
  "level" INTEGER NOT NULL CHECK ("level" > 0),
  "observedAt" TIMESTAMP(3) NOT NULL
);

CREATE UNIQUE INDEX "DailyCharacterLevel_characterId_dateKey_key"
  ON "DailyCharacterLevel" ("characterId", "dateKey");
