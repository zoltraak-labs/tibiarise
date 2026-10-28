CREATE TABLE "OverlayConfig" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "style" TEXT NOT NULL DEFAULT 'glass',
    "color" TEXT NOT NULL DEFAULT 'vocation',
    "blocks" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OverlayConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OverlayConfig_userId_key" ON "OverlayConfig"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OverlayConfig_token_key" ON "OverlayConfig"("token");

-- AddForeignKey
ALTER TABLE "OverlayConfig" ADD CONSTRAINT "OverlayConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

