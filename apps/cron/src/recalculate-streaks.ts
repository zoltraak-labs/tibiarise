import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { progressionStreak } from "@tibiarise/shared";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL!;

function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

async function main() {
  console.log(
    "Starting production streak recalculation for ACTIVE characters only (port 5435)...",
  );
  const pool = new Pool({ connectionString, max: 120 });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  // 1. Fetch character IDs that had daily experiences in the last 30 days
  console.log("Fetching active character IDs in the last 30 days...");
  const activeExps = await prisma.dailyExperience.findMany({
    where: {
      date: { gte: "2026-04-27" },
    },
    select: {
      characterId: true,
    },
    distinct: ["characterId"],
  });

  const activeCharIds = activeExps.map((e) => e.characterId);
  console.log(
    `Found ${activeCharIds.length} active characters in the last 30 days.`,
  );

  // 2. Fetch those active characters' current DB streaks
  const characters = await prisma.character.findMany({
    where: {
      id: { in: activeCharIds },
    },
    select: {
      id: true,
      name: true,
      streak: true,
    },
  });

  console.log(`Recalculating streaks for ${characters.length} characters...`);

  const chunks = chunk(characters, 100);
  let updatedCount = 0;
  let processedCount = 0;

  const startTime = Date.now();

  for (const batch of chunks) {
    await Promise.all(
      batch.map(async (char) => {
        try {
          const experiences = await prisma.dailyExperience.findMany({
            where: { characterId: char.id },
            orderBy: { date: "desc" },
            select: { value: true, date: true },
            take: 365,
          });

          const newStreak = progressionStreak(experiences);
          if (newStreak !== char.streak) {
            console.log(
              `Updating ${char.name}: ${char.streak} -> ${newStreak}`,
            );
            await prisma.character.update({
              where: { id: char.id },
              data: { streak: newStreak },
            });
            updatedCount++;
          }
        } catch (err) {
          console.error(`Failed to process ${char.name}:`, err);
        } finally {
          processedCount++;
        }
      }),
    );

    const elapsed = (Date.now() - startTime) / 1000;
    const progress = (processedCount / characters.length) * 100;
    console.log(
      `Processed ${processedCount}/${characters.length} characters (${progress.toFixed(2)}%) - Elapsed: ${elapsed.toFixed(1)}s - Updated: ${updatedCount}`,
    );
  }

  console.log(
    `\nStreak recalculation complete! Updated ${updatedCount} characters in ${((Date.now() - startTime) / 1000).toFixed(1)}s.`,
  );
  await prisma.$disconnect();
}

main().catch(console.error);
