import {
  type CronResult,
  createJobRun,
  type JobRun,
  type LogRecord,
} from "./observability";

export type ConcreteJob = "seed" | "cleanup";
export type Command = ConcreteJob | "all";
export type JobResult = {
  success: boolean;
  stats?: { worldsPartial?: number; worldsFailed?: number };
  [key: string]: unknown;
};

export type RunnerDependencies = {
  jobs: Record<ConcreteJob, () => Promise<JobResult>>;
  log: (record: LogRecord) => void;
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
  return 1;
}

export async function executeCommand(
  command: string,
  dependencies: RunnerDependencies,
): Promise<number> {
  if (!isCommand(command)) return invalidCommand(command, dependencies);

  if (command === "all") {
    const results = [
      await runConcreteJob("seed", dependencies),
      await runConcreteJob("cleanup", dependencies),
    ];
    return results.some((result) => result !== 0) ? 1 : 0;
  }

  return runConcreteJob(command, dependencies);
}
