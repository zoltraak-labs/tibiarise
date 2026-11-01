import { prisma } from "@tibiarise/database";
import "dotenv/config";
import {
  addDays,
  closedSnapshotDateKey,
  sparksForLevel,
} from "@tibiarise/shared";
import { loadUserCycles } from "./lib/pet-cycle";

/**
 * Dry run: replays `sparksForCycle` over the last 90 closed cycles of every
 * account with a verified character and prints how many days a pet would
 * need to reach Lv 10 and Lv 30. Writes nothing.
 */
const WINDOW = 90;
const BATCH = 200;
const TARGETS = [
  { level: 10, label: "Lv 10" },
  { level: 30, label: "Lv 30" },
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return Number.NaN;
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}

async function main() {
  const closed = closedSnapshotDateKey();
  const cycles = Array.from({ length: WINDOW }, (_, i) =>
    addDays(closed, i - (WINDOW - 1)),
  );
  const users = await prisma.character.findMany({
    where: { verified: true, userId: { not: null } },
    distinct: ["userId"],
    select: { userId: true },
  });
  const ids = users.flatMap((user) => (user.userId ? [user.userId] : []));
  const reached = TARGETS.map(() => [] as number[]);
  const perDay: number[] = [];
  let active = 0;

  for (let i = 0; i < ids.length; i += BATCH) {
    const group = ids.slice(i, i + BATCH);
    const byUser = await loadUserCycles(
      prisma,
      group.map((id) => ({ id, showDeathMood: false })),
      cycles,
    );
    for (const userCycles of byUser.values()) {
      const daily = userCycles.map((cycle) => cycle.result.total);
      const first = daily.findIndex((sparks) => sparks > 0);
      if (first === -1) continue;
      active += 1;
      const played = daily.slice(first);
      perDay.push(played.reduce((a, b) => a + b, 0) / played.length);
      TARGETS.forEach((target, index) => {
        let sum = 0;
        for (let day = 0; day < played.length; day += 1) {
          sum += played[day];
          if (sum >= sparksForLevel(target.level)) {
            reached[index].push(day + 1);
            break;
          }
        }
      });
    }
  }

  perDay.sort((a, b) => a - b);
  console.log(
    `pet-calibrate (dry run), cycles up to ${closed}, ${WINDOW} days`,
  );
  console.log(`accounts with a verified character: ${ids.length}`);
  console.log(`accounts with at least one day of sparks: ${active}`);
  console.log(
    `sparks per active day: p10 ${percentile(perDay, 0.1).toFixed(1)}, median ${percentile(perDay, 0.5).toFixed(1)}, p90 ${percentile(perDay, 0.9).toFixed(1)}`,
  );
  TARGETS.forEach((target, index) => {
    const days = reached[index].sort((a, b) => a - b);
    const share = active === 0 ? 0 : (days.length / active) * 100;
    console.log(
      `${target.label} (${sparksForLevel(target.level)} sparks) within ${WINDOW} days: ${days.length} of ${active} accounts (${share.toFixed(1)}%)`,
    );
    if (days.length > 0) {
      console.log(
        `  days to reach: p10 ${percentile(days, 0.1)}, median ${percentile(days, 0.5)}, p90 ${percentile(days, 0.9)}, max ${days[days.length - 1]}`,
      );
    }
  });
}

main()
  .catch((error) => {
    console.error("pet-calibrate failed", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
