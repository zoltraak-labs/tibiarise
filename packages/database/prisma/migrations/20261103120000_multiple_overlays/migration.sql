-- A user can keep several overlays.
DROP INDEX "OverlayConfig_userId_key";
CREATE INDEX "OverlayConfig_userId_idx" ON "OverlayConfig"("userId");

-- AlterTable
ALTER TABLE "OverlayConfig" ADD COLUMN     "name" TEXT NOT NULL DEFAULT 'Overlay',
ADD COLUMN     "opacity" INTEGER NOT NULL DEFAULT 85,
ADD COLUMN     "testAlertAt" TIMESTAMP(3),
ADD COLUMN     "testAlertType" "CharacterEventType";
