import { prisma } from "@tibiarise/database";
import "dotenv/config";

/** Read-only: frame distribution among tracked characters, for the PR. */
async function main() {
  const total = await prisma.character.count({
    where: { trackedDays: { gt: 0 } },
  });
  const rows = await prisma.character.groupBy({
    by: ["frameTier"],
    where: { trackedDays: { gt: 0 } },
    _count: true,
  });
  console.log(`tracked characters: ${total}`);
  for (const row of rows.sort((a, b) => b._count - a._count)) {
    console.log(
      `${row.frameTier ?? "none"}: ${row._count} (${((row._count / (total || 1)) * 100).toFixed(2)}%)`,
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
