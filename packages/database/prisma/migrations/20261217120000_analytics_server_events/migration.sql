-- Server-side product analytics: account creation date, the person's analytics
-- consent, and one row per account, surface and day of use.
--
-- Safe on a populated database. "User"."createdAt" is added without a default
-- first, so existing accounts stay NULL (their real date is unknown), and the
-- default is set afterwards for accounts created from now on. Nothing else in
-- an existing table changes, and the new table starts empty.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "createdAt" TIMESTAMP(3);
ALTER TABLE "User" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "User" ADD COLUMN "analyticsConsent" BOOLEAN;

-- CreateTable
CREATE TABLE "ProductActiveDay" (
    "userId" TEXT NOT NULL,
    "surface" TEXT NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "ProductActiveDay_pkey" PRIMARY KEY ("userId","surface","day")
);

-- CreateIndex
CREATE INDEX "ProductActiveDay_surface_day_idx" ON "ProductActiveDay"("surface", "day");

-- AddForeignKey
ALTER TABLE "ProductActiveDay" ADD CONSTRAINT "ProductActiveDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
