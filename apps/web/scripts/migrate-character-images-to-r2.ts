/**
 * Copies character photos and banners from Vercel Blob to Cloudflare R2 and
 * points each row at the new URL. The Blob files stay in place, so a rollback
 * is just restoring the old URLs; delete the Blob store once R2 is settled.
 *
 * Usage (from apps/web, with DATABASE_URL and the R2_* variables set):
 *   npm run images:migrate:r2 -- --dry-run   # list what would move
 *   npm run images:migrate:r2                # move them
 *
 * Safe to run more than once: only rows whose key is still a Blob URL move,
 * and a row is only updated if nobody replaced its image meanwhile.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import {
  createR2Store,
  isBlobKey,
  r2ConfigFrom,
} from "../src/services/character-images/storage";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const config = r2ConfigFrom(process.env);
  if (!config) {
    throw new Error(
      "R2 is not configured (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL).",
    );
  }
  const r2 = createR2Store(config);

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const rows = (
      await prisma.characterImage.findMany({
        where: { url: { not: null }, storageKey: { not: null } },
        select: {
          id: true,
          characterId: true,
          kind: true,
          contentType: true,
          url: true,
          storageKey: true,
        },
      })
    ).filter((row) => row.storageKey && isBlobKey(row.storageKey));

    console.log(
      `${rows.length} image(s) on Blob${dryRun ? " (dry run)" : ""}.`,
    );

    let moved = 0;
    let failed = 0;
    for (const row of rows) {
      if (dryRun) {
        console.log(`- ${row.kind} of ${row.characterId}: ${row.url}`);
        continue;
      }
      try {
        const response = await fetch(row.url as string);
        if (!response.ok) throw new Error(`download ${response.status}`);
        const data = Buffer.from(await response.arrayBuffer());

        const stored = await r2.put({
          characterId: row.characterId,
          kind: row.kind,
          data,
          contentType: row.contentType,
        });
        const { count } = await prisma.characterImage.updateMany({
          where: { id: row.id, storageKey: row.storageKey },
          data: { url: stored.url, storageKey: stored.key },
        });
        if (count === 0) {
          // Replaced during the run: drop the copy nobody points at.
          await r2.delete(stored.key);
          continue;
        }
        moved++;
      } catch (error) {
        failed++;
        console.error(
          `✗ ${row.id}:`,
          error instanceof Error ? error.message : error,
        );
      }
    }

    if (!dryRun) console.log(`Moved ${moved}, failed ${failed}.`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
