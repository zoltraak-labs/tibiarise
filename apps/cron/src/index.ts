import "dotenv/config";
import { runAchievements } from "./achievements";
import { deleteOldExperience } from "./delete-old-experience";
import { log } from "./lib/observability";
import { posthog } from "./lib/posthog";
import { executeCommand } from "./lib/runner";
import { seedPlayersExperience } from "./seed-experience";

export async function main(args = process.argv.slice(2)): Promise<number> {
  return executeCommand(args[0] ?? "seed", {
    jobs: {
      seed: seedPlayersExperience,
      achievements: () => runAchievements(),
      cleanup: deleteOldExperience,
    },
    log,
    posthog,
    scheduleLabel: process.env.CRON_SCHEDULE_LABEL,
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
