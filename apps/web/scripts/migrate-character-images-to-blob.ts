/**
 * Moves character photos and banners still stored as bytes in Postgres to
 * the configured object storage (Vercel Blob today), then clears the bytes.
 *
 * Usage (from apps/web, with DATABASE_URL and BLOB_READ_WRITE_TOKEN set):
 *   npm run images:migrate -- --dry-run   # list what would move
 *   npm run images:migrate                # move them
 *
 * Safe to run more than once: rows that already have a URL are skipped, and
 * each row is only cleared after its upload succeeded.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { getCharacterImageStore } from "../src/services/character-images/storage";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const store = getCharacterImageStore();
  if (!store && !dryRun) {
    throw new Error("No object storage configured (BLOB_READ_WRITE_TOKEN).");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const rows = await prisma.characterImage.findMany({
      where: { url: null, data: { not: null } },
      select: { id: true, characterId: true, kind: true, contentType: true },
    });
    console.log(
      `${rows.length} image(s) to move${dryRun ? " (dry run)" : ""}.`,
    );

    let moved = 0;
    for (const row of rows) {
      if (dryRun || !store) {
        console.log(`- ${row.kind} of ${row.characterId} (${row.id})`);
        continue;
      }
      // One row at a time keeps memory flat: each image is a few hundred KB.
      const full = await prisma.characterImage.findUnique({
        where: { id: row.id },
        select: { data: true },
      });
      if (!full?.data) continue;

      const stored = await store.put({
        characterId: row.characterId,
        kind: row.kind,
        data: Buffer.from(full.data),
        contentType: row.contentType,
      });
      try {
        await prisma.characterImage.update({
          where: { id: row.id },
          data: { url: stored.url, storageKey: stored.key, data: null },
        });
        moved += 1;
        console.log(`✓ ${row.kind} of ${row.characterId} → ${stored.url}`);
      } catch (error) {
        await store.delete(stored.key).catch(() => {});
        throw error;
      }
    }

    if (!dryRun) console.log(`Moved ${moved} of ${rows.length}.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
