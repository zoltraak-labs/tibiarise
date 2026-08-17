CREATE TYPE "PartyPublicView" AS ENUM ('XP', 'PROFIT');

ALTER TABLE "Party"
ADD COLUMN "publicView" "PartyPublicView" NOT NULL DEFAULT 'XP';
