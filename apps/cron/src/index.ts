import "./instrument";
import * as Sentry from "@sentry/node";
import { deleteOldExperience } from "./delete-old-experience";
import { log } from "./lib/observability";
import { executeCommand } from "./lib/runner";
import { seedPlayersExperience } from "./seed-experience";

export async function main(args = process.argv.slice(2)): Promise<number> {
  return executeCommand(args[0] ?? "seed", {
    jobs: {
      seed: seedPlayersExperience,
      cleanup: deleteOldExperience,
    },
    log,
    sentry: Sentry,
  });
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch(async (error) => {
    Sentry.captureException(error, { tags: { phase: "cron.bootstrap" } });
    await Sentry.flush(2_000);
    process.exitCode = 1;
  });
