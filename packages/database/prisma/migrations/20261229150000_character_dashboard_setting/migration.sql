-- What the owner sets on the personal dashboard. Read only while "userId"
-- still owns the character, so a sold character starts clean.
CREATE TABLE "CharacterDashboardSetting" (
    "characterId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "goalLevel" INTEGER,
    "exactXp" BIGINT,
    "exactXpAt" TIMESTAMP(3),

    CONSTRAINT "CharacterDashboardSetting_pkey" PRIMARY KEY ("characterId")
);

ALTER TABLE "CharacterDashboardSetting" ADD CONSTRAINT "CharacterDashboardSetting_characterId_fkey"
    FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
