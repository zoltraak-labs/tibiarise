-- Character images move to object storage (Vercel Blob). Bytes stay optional
-- so existing rows keep working until they are migrated.
ALTER TABLE "CharacterImage" ALTER COLUMN "data" DROP NOT NULL;
ALTER TABLE "CharacterImage" ADD COLUMN "url" TEXT;
ALTER TABLE "CharacterImage" ADD COLUMN "storageKey" TEXT;
