import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { flagOutlierDays, pvpFamilyOf } from "@tibiarise/shared";

/**
 * Read-only calibration of the hardcore outlier factor. Not part of the
 * deploy: for hardcore and regular worlds it prints how many server saves
 * with XP would exceed 2×, 3×, 4× and 5× the trailing 30-day median.
 */
const FACTORS = [2, 3, 4, 5];
const BATCH = 500;

async function main() {
  const worlds = await prisma.world.findMany();
  const familyOf = new Map(worlds.map((w) => [w.name, pvpFamilyOf(w.pvpType)]));
  const totals = {
    hardcore: { days: 0, over: FACTORS.map(() => 0) },
    regular: { days: 0, over: FACTORS.map(() => 0) },
  };

  const characters = await prisma.character.findMany({
    select: { id: true, world: true },
  });
  for (let i = 0; i < characters.length; i += BATCH) {
    const group = characters.slice(i, i + BATCH);
    const rows = await prisma.dailyExperience.findMany({
      where: { characterId: { in: group.map((c) => c.id) } },
      select: { characterId: true, dateKey: true, date: true, xpGained: true },
    });
    const byCharacter = new Map<string, { date: string; xp: number }[]>();
    for (const row of rows) {
      const list = byCharacter.get(row.characterId) ?? [];
      list.push({
        date: row.dateKey ?? row.date.slice(0, 10),
        xp: Number(row.xpGained),
      });
      byCharacter.set(row.characterId, list);
    }
    for (const character of group) {
      const family = familyOf.get(character.world) ?? "regular";
      const days = byCharacter.get(character.id) ?? [];
      FACTORS.forEach((factor, index) => {
        const flagged = flagOutlierDays(days, factor);
        if (index === 0) {
          totals[family].days += flagged.filter((d) => d.xp > 0).length;
        }
        totals[family].over[index] += flagged.filter((d) => d.outlier).length;
      });
    }
  }

  console.log(
    "| family | days with XP | " +
      FACTORS.map((f) => `> ${f}×`).join(" | ") +
      " |",
  );
  console.log(`|---|---|${FACTORS.map(() => "---").join("|")}|`);
  for (const [family, value] of Object.entries(totals)) {
    const cells = value.over.map(
      (count) =>
        `${count} (${value.days ? ((count / value.days) * 100).toFixed(2) : "0"}%)`,
    );
    console.log(`| ${family} | ${value.days} | ${cells.join(" | ")} |`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
