import "./instrument";
import * as Sentry from "@sentry/node";
import { deleteOldExperience } from "./delete-old-experience";
import { createJobRun, log, monitorConfig } from "./lib/observability";
import { seedPlayersExperience } from "./seed-experience";

async function main() {
  const args = process.argv.slice(2);
  const job = args[0] || "seed"; // Default to seed job
  const run = createJobRun(job);
  const monitorSlug = `tibiarise-${job}`;
  const config = monitorConfig(job);
  const checkInId = Sentry.captureCheckIn(
    { monitorSlug, status: "in_progress" },
    config,
  );

  log("info", "cron.job.started", run);

  try {
    let result: unknown;
    let success = false;

    switch (job) {
      case "seed": {
        const seed = await seedPlayersExperience();
        result = seed;
        success = seed.success;
        break;
      }

      case "cleanup": {
        const cleanup = await deleteOldExperience();
        result = cleanup;
        success = cleanup.success;
        break;
      }

      case "all": {
        // Run both jobs
        const seed = await seedPlayersExperience();
        const cleanup = await deleteOldExperience();
        result = { seed, cleanup };
        success = seed.success && cleanup.success;
        break;
      }

      default:
        throw new Error(
          `Unknown job: ${job}. Available jobs: seed, cleanup, all`,
        );
    }

    const completion = {
      ...run,
      durationMs: Date.now() - run.startedAt,
      result,
    };
    log(
      success ? "info" : "error",
      `cron.job.${success ? "completed" : "failed"}`,
      completion,
    );
    Sentry.captureCheckIn({
      checkInId,
      monitorSlug,
      status: success ? "ok" : "error",
      duration: (Date.now() - run.startedAt) / 1000,
    });
    await Sentry.flush(2_000);
    process.exit(success ? 0 : 1);
  } catch (error) {
    const failure = { ...run, durationMs: Date.now() - run.startedAt, error };
    log("error", "cron.job.failed", failure);
    Sentry.captureException(error, { tags: { job, jobRunId: run.jobRunId } });
    Sentry.captureCheckIn({
      checkInId,
      monitorSlug,
      status: "error",
      duration: (Date.now() - run.startedAt) / 1000,
    });
    await Sentry.flush(2_000);
    process.exit(1);
  }
}

main();
