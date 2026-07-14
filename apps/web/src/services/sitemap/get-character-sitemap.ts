import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { CHARACTER_SITEMAP_PAGE_SIZE } from "@/lib/sitemap";

interface CountRow {
  count: bigint;
}

interface CharacterRow {
  name: string;
  lastModified: Date;
}

function fixturesEnabled(): boolean {
  return process.env.SEO_CONTRACT_FIXTURES === "1";
}

async function queryEligibleCharacterCount(): Promise<number> {
  if (fixturesEnabled()) return 1;

  const rows = await prisma.$queryRaw<CountRow[]>`
    SELECT COUNT(*)::bigint AS count
    FROM (
      SELECT c.id
      FROM "Character" AS c
      INNER JOIN "DailyExperience" AS e
        ON e."characterId" = c.id
      WHERE c.verified = true
      GROUP BY c.id
      HAVING COUNT(e.id) > 1
    ) AS eligible_characters
  `;
  return Number(rows[0]?.count ?? 0);
}

async function queryEligibleCharacters(page: number): Promise<CharacterRow[]> {
  if (fixturesEnabled()) {
    return page === 0
      ? [
          {
            name: "SEO Contract Knight",
            lastModified: new Date("2026-01-03T00:00:00.000Z"),
          },
        ]
      : [];
  }

  const offset = page * CHARACTER_SITEMAP_PAGE_SIZE;
  return prisma.$queryRaw<CharacterRow[]>`
    SELECT
      c.name,
      GREATEST(c."updatedAt", MAX(e."updatedAt")) AS "lastModified"
    FROM "Character" AS c
    INNER JOIN "DailyExperience" AS e
      ON e."characterId" = c.id
    WHERE c.verified = true
    GROUP BY c.id
    HAVING COUNT(e.id) > 1
    ORDER BY c.id
    LIMIT ${CHARACTER_SITEMAP_PAGE_SIZE}
    OFFSET ${offset}
  `;
}

export const getEligibleCharacterCount = unstable_cache(
  queryEligibleCharacterCount,
  ["eligible-character-sitemap-count"],
  { revalidate: 3600 },
);

export const getEligibleCharacters = unstable_cache(
  queryEligibleCharacters,
  ["eligible-character-sitemap-page"],
  { revalidate: 3600 },
);
