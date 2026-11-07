-- Character names are unique regardless of case.
--
-- "Character"."name" is unique, but case-sensitively, so "Foo Bar" and
-- "foo bar" could both exist and split one character's history in two.
--
-- !! RUN THE MERGE BEFORE DEPLOYING THIS MIGRATION !!
--   npm run merge-duplicates --workspace=@tibiarise/cron              (dry run)
--   npm run merge-duplicates --workspace=@tibiarise/cron -- --apply   (merge)
-- It joins every group of rows whose lower(name) match. This migration refuses
-- to run while any remain, and then nothing changes (Prisma applies the file
-- in one transaction).
--
-- The unique index on "name" stays. The plain lower(name) index it replaces is
-- dropped: the unique one serves the same lookups.
DO $$
DECLARE
  duplicate_names integer;
BEGIN
  SELECT count(*) INTO duplicate_names FROM (
    SELECT 1 FROM "Character" GROUP BY lower("name") HAVING count(*) > 1
  ) AS duplicates;

  IF duplicate_names > 0 THEN
    RAISE EXCEPTION
      'Cannot create Character_name_lower_key: % character names exist in more than one casing. Run "npm run merge-duplicates --workspace=@tibiarise/cron -- --apply" first, then deploy this migration again.',
      duplicate_names;
  END IF;
END $$;

CREATE UNIQUE INDEX "Character_name_lower_key" ON "Character" (lower("name"));

DROP INDEX IF EXISTS "Character_name_lower_idx";
