-- AlterTable
ALTER TABLE "Pet" ADD COLUMN     "weeklyRecap" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weeklyRecapLocale" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "weeklyRecapSentCycle" DATE;
