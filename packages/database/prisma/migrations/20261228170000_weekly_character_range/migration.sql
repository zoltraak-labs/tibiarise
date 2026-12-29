CREATE TABLE "WeeklyCharacterRange" (
  "characterId" TEXT NOT NULL REFERENCES "Character"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "weekStart" TEXT NOT NULL,
  "asOfKey" TEXT NOT NULL,
  "computedAt" TIMESTAMP(3) NOT NULL,
  "weeklyXp" BIGINT NOT NULL,
  level INTEGER NOT NULL,
  "bandPct" INTEGER NOT NULL,
  "anyVocation" BOOLEAN NOT NULL,
  "cohortSize" INTEGER NOT NULL,
  insufficient BOOLEAN NOT NULL,
  position INTEGER,
  percentile DOUBLE PRECISION,
  distribution INTEGER[] NOT NULL CHECK (cardinality(distribution) = 24),
  "characterBar" INTEGER NOT NULL CHECK ("characterBar" BETWEEN 0 AND 23),
  PRIMARY KEY ("characterId","weekStart")
);
CREATE INDEX "WeeklyCharacterRange_weekStart_idx" ON "WeeklyCharacterRange" ("weekStart");

CREATE TABLE "WeeklyRangeNeighbour" (
  "characterId" TEXT NOT NULL,
  "weekStart" TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot IN (-2,-1,1,2)),
  "neighbourId" TEXT NOT NULL REFERENCES "Character"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "weeklyXp" BIGINT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY ("characterId","weekStart",slot),
  FOREIGN KEY ("characterId","weekStart") REFERENCES "WeeklyCharacterRange" ("characterId","weekStart") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "WeeklyRangeNeighbour_neighbourId_idx" ON "WeeklyRangeNeighbour" ("neighbourId");
