import "dotenv/config";
import { runAchievements } from "./achievements";
import { backfillSnapshots } from "./backfill-snapshots";
import { checkCharacterOwnership } from "./check-character-ownership";
import { cleanup } from "./cleanup";
import { createAdvisoryJobLock } from "./lib/job-lock";
import { log } from "./lib/observability";
import { posthog } from "./lib/posthog";
import { executeCommand, parseBerlinHours } from "./lib/runner";
import { installShutdownHandlers } from "./lib/shutdown";
import { runMergeDuplicates } from "./merge-duplicate-characters";
import { mergeRenamedCharacters } from "./merge-renamed-characters";
import { runPetFeed } from "./pet-feed";
import { runProductSnapshot } from "./product-snapshot";
import { seedPlayersExperience } from "./seed-experience";
import { runWeeklyRecap } from "./weekly-recap";
import { computeWorldRankings } from "./world-rankings";

installShutdownHandlers({ log, posthog });

export async function main(args = process.argv.slice(2)): Promise<number> {
  return executeCommand(args[0] ?? "seed", {
    jobs: {
      seed: seedPlayersExperience,
      rankings: () => computeWorldRankings(),
      achievements: () => runAchievements(),
      "pet-feed": () => runPetFeed(),
      cleanup,
      ownership: checkCharacterOwnership,
      renames: mergeRenamedCharacters,
      backfill: backfillSnapshots,
      "merge-duplicates": runMergeDuplicates,
      snapshot: () => runProductSnapshot(posthog),
      "weekly-recap": () => runWeeklyRecap(),
    },
    log,
    posthog,
    acquireLock: createAdvisoryJobLock(),
    scheduleLabel: process.env.CRON_SCHEDULE_LABEL,
    berlinHours: parseBerlinHours(args.slice(1)),
  });
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error) => {
    console.error("Cron bootstrap failed", error);
    process.exitCode = 1;
  });
