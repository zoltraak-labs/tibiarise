import type * as Sentry from "@sentry/node";
import {
  type CronResult,
  createJobRun,
  type JobRun,
  type LogRecord,
  monitorConfig,
} from "./observability";

export type ConcreteJob = "seed" | "cleanup";
export type Command = ConcreteJob | "all";
export type JobResult = {
  success: boolean;
  stats?: { worldsPartial?: number; worldsFailed?: number };
  [key: string]: unknown;
};

type CheckIn = Parameters<typeof Sentry.captureCheckIn>[0];
type CheckInConfig = Parameters<typeof Sentry.captureCheckIn>[1];

export type RunnerDependencies = {
  jobs: Record<ConcreteJob, () => Promise<JobResult>>;
  log: (record: LogRecord) => void;
  sentry: {
    captureCheckIn: (checkIn: CheckIn, config?: CheckInConfig) => string;
    captureException: (
      ...args: Parameters<typeof Sentry.captureException>
    ) => ReturnType<typeof Sentry.captureException>;
    captureMessage: (
      ...args: Parameters<typeof Sentry.captureMessage>
    ) => ReturnType<typeof Sentry.captureMessage>;
    flush: typeof Sentry.flush;
  };
  now?: () => number;
  createId?: () => string;
};

function isCommand(command: string): command is Command {
  return command === "seed" || command === "cleanup" || command === "all";
}

function classifyResult(result: JobResult): CronResult {
  if ((result.stats?.worldsPartial ?? 0) > 0) return "partial_failure";
  return result.success ? "success" : "returned_failure";
}

async function runConcreteJob(
  job: ConcreteJob,
  dependencies: RunnerDependencies,
): Promise<number> {
  const now = dependencies.now ?? Date.now;
  const run = createJobRun(job, now, dependencies.createId);
  const monitorSlug = `tibiarise-${job}`;
  const checkInId = dependencies.sentry.captureCheckIn(
    { monitorSlug, status: "in_progress" },
    monitorConfig(job),
  );

  dependencies.log({
    ...run,
    level: "info",
    event: "cron.job.started",
    result: "started",
  });

  try {
    const details = await dependencies.jobs[job]();
    const result = classifyResult(details);
    const succeeded = result === "success";
    const durationMs = Math.max(0, now() - run.startedAt);

    dependencies.log({
      ...run,
      level: succeeded ? "info" : "error",
      event: succeeded ? "cron.job.completed" : "cron.job.failed",
      result,
      durationMs,
      details,
    });

    if (!succeeded) {
      dependencies.sentry.captureMessage("Cron job returned a failure", {
        level: "error",
        tags: { job, jobRunId: run.jobRunId, result },
        extra: { details },
      });
    }

    dependencies.sentry.captureCheckIn({
      checkInId,
      monitorSlug,
      status: succeeded ? "ok" : "error",
      duration: durationMs / 1_000,
    });
    return succeeded ? 0 : 1;
  } catch (error) {
    const durationMs = Math.max(0, now() - run.startedAt);
    dependencies.log({
      ...run,
      level: "error",
      event: "cron.job.failed",
      result: "exception",
      durationMs,
      error,
    });
    dependencies.sentry.captureException(error, {
      tags: { job, jobRunId: run.jobRunId, result: "exception" },
    });
    dependencies.sentry.captureCheckIn({
      checkInId,
      monitorSlug,
      status: "error",
      duration: durationMs / 1_000,
    });
    return 1;
  }
}

function invalidCommand(
  command: string,
  dependencies: RunnerDependencies,
): number {
  const now = dependencies.now ?? Date.now;
  const run: JobRun = createJobRun(command, now, dependencies.createId);
  const error = new Error(
    `Unknown job: ${command}. Available jobs: seed, cleanup, all`,
  );

  dependencies.log({
    ...run,
    level: "error",
    event: "cron.command.invalid",
    result: "invalid_command",
    durationMs: Math.max(0, now() - run.startedAt),
    error,
  });
  dependencies.sentry.captureException(error, {
    tags: {
      job: command,
      jobRunId: run.jobRunId,
      result: "invalid_command",
    },
  });
  return 1;
}

export async function executeCommand(
  command: string,
  dependencies: RunnerDependencies,
): Promise<number> {
  let exitCode: number;

  if (!isCommand(command)) {
    exitCode = invalidCommand(command, dependencies);
  } else if (command === "all") {
    const results = [
      await runConcreteJob("seed", dependencies),
      await runConcreteJob("cleanup", dependencies),
    ];
    exitCode = results.some((result) => result !== 0) ? 1 : 0;
  } else {
    exitCode = await runConcreteJob(command, dependencies);
  }

  await dependencies.sentry.flush(2_000);
  return exitCode;
}
