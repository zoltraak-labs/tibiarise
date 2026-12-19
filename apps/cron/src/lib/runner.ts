import { berlinHour } from "@tibiarise/shared";
import {
  type CronResult,
  createJobRun,
  type JobRun,
  type LogRecord,
} from "./observability";
import { isSmallPartialSeedFailure } from "./seed-partial";
import { clearActiveJob, setActiveJob } from "./shutdown";

/**
 * `backfill` and `merge-duplicates` are manual: never part of `all`, not
 * scheduled. `snapshot` is scheduled once a day on its own: it only reports
 * product totals to PostHog. `weekly-recap` is scheduled once a week on its own:
 * it e-mails the opted-in pets' recap.
 */
export type ConcreteJob =
  | "seed"
  | "rankings"
  | "achievements"
  | "pet-feed"
  | "cleanup"
  | "ownership"
  | "renames"
  | "backfill"
  | "merge-duplicates"
  | "snapshot"
  | "weekly-recap";
export type Command = ConcreteJob | "all";
export type JobResult = {
  success: boolean;
  stats?: {
    worldsPartial?: number;
    worldsFailed?: number;
    failedPagesCount?: number;
  };
  partialWorlds?: unknown;
  failedWorlds?: unknown;
  pageFailures?: unknown;
  pageFailuresTruncated?: unknown;
  worldsFallback?: unknown;
  worldsSource?: unknown;
  worldsApiError?: unknown;
  [key: string]: unknown;
};

type ConcreteJobOutcome = {
  exitCode: number;
  skipped: boolean;
  result?: CronResult;
  details?: JobResult;
};

export type CronPostHog = {
  capture: (event: string, properties: Record<string, unknown>) => void;
  captureException: (
    error: unknown,
    properties?: Record<string, unknown>,
  ) => void;
  flush: () => Promise<void>;
};

/**
 * Returns a release function when the job's lock was acquired, `null` when
 * another run of the same job holds it.
 */
export type JobLock = (
  job: ConcreteJob,
) => Promise<(() => Promise<void>) | null>;

export type RunnerDependencies = {
  // Keeps two runs of the same job from overlapping. Omitted: no locking.
  acquireLock?: JobLock;
  jobs: Record<ConcreteJob, () => Promise<JobResult>>;
  log: (record: LogRecord) => void;
  posthog?: CronPostHog;
  now?: () => number;
  createId?: () => string;
  // Identifies which schedule started this run (e.g. "seed-04:00"). Lets a
  // PostHog alert group consecutive partial results by schedule.
  scheduleLabel?: string;
  // Berlin hours (0-23) this run may start in. Coolify fires schedules in the
  // server's time zone, which does not move with Berlin's daylight saving, so
  // a task is scheduled every hour and this keeps only the hour that matters.
  berlinHours?: number[];
};

const BERLIN_HOURS_FLAG = "--berlin-hours=";

/** Reads `--berlin-hours=1,4,7` from the arguments after the command. */
export function parseBerlinHours(args: string[]): number[] | undefined {
  const flag = args.find((arg) => arg.startsWith(BERLIN_HOURS_FLAG));
  if (!flag) return undefined;
  const values = flag
    .slice(BERLIN_HOURS_FLAG.length)
    .split(",")
    .map((value) => value.trim());
  const hours = values.map(Number);
  if (
    values.some((value) => value === "") ||
    hours.some((hour) => !Number.isInteger(hour) || hour < 0 || hour > 23)
  ) {
    throw new Error(`Invalid ${flag}, expected hours 0-23 like 1,4,7`);
  }
  return hours;
}

function scheduleProperties(
  dependencies: RunnerDependencies,
): Record<string, string> {
  return dependencies.scheduleLabel
    ? { schedule: dependencies.scheduleLabel }
    : {};
}

function isCommand(command: string): command is Command {
  return (
    command === "seed" ||
    command === "rankings" ||
    command === "achievements" ||
    command === "pet-feed" ||
    command === "cleanup" ||
    command === "ownership" ||
    command === "renames" ||
    command === "backfill" ||
    command === "merge-duplicates" ||
    command === "snapshot" ||
    command === "weekly-recap" ||
    command === "all"
  );
}

function classifyResult(result: JobResult): CronResult {
  if ((result.stats?.worldsPartial ?? 0) > 0) return "partial_failure";
  return result.success ? "success" : "returned_failure";
}

function seedDiagnosticProperties(
  job: ConcreteJob,
  details: JobResult,
): Record<string, unknown> {
  if (job !== "seed") return {};
  const properties: Record<string, unknown> = {};
  if (Array.isArray(details.partialWorlds)) {
    properties.partialWorlds = details.partialWorlds;
  }
  if (Array.isArray(details.failedWorlds)) {
    properties.failedWorlds = details.failedWorlds;
  }
  if (Array.isArray(details.pageFailures)) {
    properties.pageFailures = details.pageFailures;
  }
  if (details.pageFailuresTruncated === true) {
    properties.pageFailuresTruncated = true;
  }
  if (details.worldsFallback === true) {
    properties.worldsFallback = true;
  }
  if (typeof details.worldsSource === "string") {
    properties.worldsSource = details.worldsSource;
  }
  if (details.worldsApiError && typeof details.worldsApiError === "object") {
    properties.worldsApiError = details.worldsApiError;
  }
  return properties;
}

async function runConcreteJob(
  job: ConcreteJob,
  dependencies: RunnerDependencies,
  // `chain` lists the jobs that would follow this one. When the lock is held
  // they are not run, and `skipped` tells the caller.
  chain: ConcreteJob[] = [],
): Promise<ConcreteJobOutcome> {
  const now = dependencies.now ?? Date.now;
  const run = createJobRun(job, now, dependencies.createId);

  let release: (() => Promise<void>) | null = null;
  if (dependencies.acquireLock) {
    try {
      release = await dependencies.acquireLock(job);
    } catch (error) {
      dependencies.log({
        ...run,
        level: "error",
        event: "cron.job.failed",
        result: "exception",
        durationMs: Math.max(0, now() - run.startedAt),
        error,
      });
      dependencies.posthog?.captureException(error, {
        job,
        jobRunId: run.jobRunId,
        result: "exception",
        ...scheduleProperties(dependencies),
      });
      return { exitCode: 1, skipped: false };
    }
    if (!release) {
      dependencies.log({
        ...run,
        level: "info",
        event: "cron.job.skipped",
        result: "skipped",
        details: {
          reason: "skipped: already running",
          ...(chain.length > 0 ? { chainSkipped: chain } : {}),
        },
      });
      return { exitCode: 0, skipped: true };
    }
  }

  try {
    return await executeLockedJob(job, run, dependencies);
  } finally {
    try {
      await release?.();
    } catch (error) {
      console.error(`Releasing the ${job} lock failed`, error);
    }
  }
}

async function executeLockedJob(
  job: ConcreteJob,
  run: JobRun,
  dependencies: RunnerDependencies,
): Promise<ConcreteJobOutcome> {
  const now = dependencies.now ?? Date.now;

  dependencies.log({
    ...run,
    level: "info",
    event: "cron.job.started",
    result: "started",
  });
  dependencies.posthog?.capture("cron_job_started", {
    job,
    jobRunId: run.jobRunId,
    ...scheduleProperties(dependencies),
  });
  setActiveJob({
    job,
    jobRunId: run.jobRunId,
    startedAt: run.startedAt,
  });

  try {
    const details = await dependencies.jobs[job]();
    const result = classifyResult(details);
    const succeeded = result === "success";
    const durationMs = Math.max(0, now() - run.startedAt);
    const stats = details.stats ?? {};
    const diagnostics = seedDiagnosticProperties(job, details);

    if (job === "seed" && details.worldsFallback === true) {
      dependencies.log({
        ...run,
        level: "warn",
        event: "cron.seed.worlds_fallback",
        result,
        durationMs,
        details: {
          worldsSource: details.worldsSource,
          worldsApiError: details.worldsApiError,
        },
      });
      dependencies.posthog?.capture("cron_seed_worlds_fallback", {
        job,
        jobRunId: run.jobRunId,
        worldsSource: details.worldsSource ?? "database",
        ...(details.worldsApiError
          ? { worldsApiError: details.worldsApiError }
          : {}),
        ...scheduleProperties(dependencies),
      });
    }

    dependencies.log({
      ...run,
      level: succeeded ? "info" : "error",
      event: succeeded ? "cron.job.completed" : "cron.job.failed",
      result,
      durationMs,
      details,
    });
    dependencies.posthog?.capture(
      succeeded ? "cron_job_completed" : "cron_job_failed",
      {
        job,
        jobRunId: run.jobRunId,
        result,
        durationMs,
        worldsPartial: stats.worldsPartial ?? 0,
        worldsFailed: stats.worldsFailed ?? 0,
        failedPagesCount: stats.failedPagesCount ?? 0,
        ...diagnostics,
        ...scheduleProperties(dependencies),
      },
    );

    return {
      exitCode: succeeded ? 0 : 1,
      skipped: false,
      result,
      details,
    };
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
    dependencies.posthog?.captureException(error, {
      job,
      jobRunId: run.jobRunId,
      result: "exception",
      durationMs,
      ...scheduleProperties(dependencies),
    });
    return { exitCode: 1, skipped: false, result: "exception" };
  } finally {
    clearActiveJob(run.jobRunId);
  }
}

function skippedRun(
  command: Command,
  hour: number,
  dependencies: RunnerDependencies,
): number {
  const now = dependencies.now ?? Date.now;
  const run = createJobRun(command, now, dependencies.createId);
  dependencies.log({
    ...run,
    level: "info",
    event: "cron.job.skipped",
    result: "skipped",
    details: { berlinHour: hour, berlinHours: dependencies.berlinHours },
  });
  return 0;
}

function invalidCommand(
  command: string,
  dependencies: RunnerDependencies,
): number {
  const now = dependencies.now ?? Date.now;
  const run: JobRun = createJobRun(command, now, dependencies.createId);
  const error = new Error(
    `Unknown job: ${command}. Available jobs: seed, rankings, achievements, pet-feed, cleanup, ownership, renames, backfill, merge-duplicates, snapshot, weekly-recap, all`,
  );

  dependencies.log({
    ...run,
    level: "error",
    event: "cron.command.invalid",
    result: "invalid_command",
    durationMs: Math.max(0, now() - run.startedAt),
    error,
  });
  dependencies.posthog?.captureException(error, {
    job: command,
    jobRunId: run.jobRunId,
    result: "invalid_command",
  });
  return 1;
}

export async function executeCommand(
  command: string,
  dependencies: RunnerDependencies,
): Promise<number> {
  let exitCode: number;
  const now = dependencies.now ?? Date.now;
  const hour = dependencies.berlinHours
    ? berlinHour(new Date(now()))
    : undefined;

  if (!isCommand(command)) {
    exitCode = invalidCommand(command, dependencies);
  } else if (hour !== undefined && !dependencies.berlinHours?.includes(hour)) {
    exitCode = skippedRun(command, hour, dependencies);
  } else if (command === "all") {
    const results = [
      await runConcreteJob("seed", dependencies),
      await runConcreteJob("rankings", dependencies),
      await runConcreteJob("achievements", dependencies),
      await runConcreteJob("pet-feed", dependencies),
      await runConcreteJob("cleanup", dependencies),
    ];
    exitCode = results.some((result) => result.exitCode !== 0) ? 1 : 0;
  } else if (command === "seed") {
    // The server save is the trigger: count it right after it is ingested.
    // A seed skipped because another run holds its lock is still being
    // written by that run, whose own chain counts it once it finishes.
    // A small partial failure still rebuilds rankings: every world returned
    // some pages, and only a handful of pages were missing.
    const seedOutcome = await runConcreteJob("seed", dependencies, [
      "rankings",
      "achievements",
      "pet-feed",
    ]);
    exitCode = seedOutcome.exitCode;
    const continueChain =
      !seedOutcome.skipped &&
      (seedOutcome.exitCode === 0 ||
        (seedOutcome.result === "partial_failure" &&
          isSmallPartialSeedFailure(seedOutcome.details?.stats)));
    if (continueChain) {
      // A failed ranking rebuild keeps the previous rankings: it must not
      // hold back the achievements and the pet feed, but it fails the command.
      const rankingsExit = await runConcreteJob("rankings", dependencies);
      const achievementsExit = await runConcreteJob(
        "achievements",
        dependencies,
      );
      let chainExit = achievementsExit.exitCode;
      if (chainExit === 0) {
        chainExit = (await runConcreteJob("pet-feed", dependencies)).exitCode;
      }
      if (rankingsExit.exitCode !== 0) chainExit = rankingsExit.exitCode;
      if (exitCode === 0) exitCode = chainExit;
      else if (chainExit !== 0) exitCode = chainExit;
    }
  } else {
    exitCode = (await runConcreteJob(command, dependencies)).exitCode;
  }

  try {
    await dependencies.posthog?.flush();
  } catch (error) {
    console.error("PostHog flush failed", error);
  }
  return exitCode;
}
