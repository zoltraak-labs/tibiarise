CREATE TYPE "CharacterImageKind" AS ENUM ('avatar', 'banner');

-- CreateEnum
CREATE TYPE "CharacterImageStatus" AS ENUM ('visible', 'hidden');

-- CreateTable
CREATE TABLE "CharacterImage" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "kind" "CharacterImageKind" NOT NULL,
    "status" "CharacterImageStatus" NOT NULL DEFAULT 'visible',
    "contentType" TEXT NOT NULL DEFAULT 'image/webp',
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterImageReport" (
    "id" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterImageReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CharacterImage_characterId_kind_key" ON "CharacterImage"("characterId", "kind");

-- CreateIndex
CREATE INDEX "CharacterImageReport_imageId_idx" ON "CharacterImageReport"("imageId");

-- AddForeignKey
ALTER TABLE "CharacterImage" ADD CONSTRAINT "CharacterImage_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterImageReport" ADD CONSTRAINT "CharacterImageReport_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "CharacterImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

