-- CreateEnum
CREATE TYPE "PetSpecies" AS ENUM ('brie', 'pipo', 'brasa', 'musgo', 'bo');

-- CreateEnum
CREATE TYPE "PetMotion" AS ENUM ('system', 'always', 'static');

-- CreateTable
CREATE TABLE "Pet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "species" "PetSpecies" NOT NULL,
    "name" TEXT,
    "chosenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hatchedAt" TIMESTAMP(3),
    "sparks" INTEGER NOT NULL DEFAULT 0,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "accessories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastMealSeenCycle" DATE,
    "lastStageSeen" TEXT,
    "lastVisitAt" TIMESTAMP(3),
    "showOnProfile" BOOLEAN NOT NULL DEFAULT true,
    "showOnRiseCard" BOOLEAN NOT NULL DEFAULT true,
    "showOnOverlay" BOOLEAN NOT NULL DEFAULT true,
    "showInParty" BOOLEAN NOT NULL DEFAULT true,
    "showDeathMood" BOOLEAN NOT NULL DEFAULT false,
    "motion" "PetMotion" NOT NULL DEFAULT 'system',

    CONSTRAINT "Pet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetFeed" (
    "id" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "cycleDate" DATE NOT NULL,
    "sparks" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "characterId" TEXT,
    "mood" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PetFeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pet_userId_key" ON "Pet"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PetFeed_petId_cycleDate_key" ON "PetFeed"("petId", "cycleDate");

-- AddForeignKey
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetFeed" ADD CONSTRAINT "PetFeed_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
