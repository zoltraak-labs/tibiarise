import { randomUUID } from "node:crypto";

export type LogLevel = "info" | "warn" | "error";
export type CronResult =
  | "started"
  | "success"
  | "returned_failure"
  | "partial_failure"
  | "exception"
  | "interrupted"
  | "invalid_command"
  | "skipped";

export type JobRun = {
  job: string;
  jobRunId: string;
  startedAt: number;
};

export type LogRecord = JobRun & {
  level: LogLevel;
  event: string;
  result: CronResult;
  durationMs?: number;
  details?: unknown;
  error?: unknown;
};

type Stream = { write(chunk: string): unknown };
function serializeError(error: unknown) {
  if (!(error instanceof Error)) return error;
  return { name: error.name, message: error.message, stack: error.stack };
}

export function createLogger({
  stdout = process.stdout,
  stderr = process.stderr,
  now = () => new Date(),
  environment = process.env,
}: {
  stdout?: Stream;
  stderr?: Stream;
  now?: () => Date;
  environment?: Record<string, string | undefined>;
} = {}) {
  return (record: LogRecord) => {
    const payload = JSON.stringify({
      timestamp: now().toISOString(),
      level: record.level,
      service: "cron",
      environment: environment.NODE_ENV ?? null,
      release: environment.VERCEL_GIT_COMMIT_SHA ?? null,
      event: record.event,
      job: record.job,
      jobRunId: record.jobRunId,
      result: record.result,
      ...(record.durationMs === undefined
        ? {}
        : { durationMs: record.durationMs }),
      ...(record.details === undefined ? {} : { details: record.details }),
      ...(record.error === undefined
        ? {}
        : { error: serializeError(record.error) }),
    });

    const stream = record.level === "info" ? stdout : stderr;
    stream.write(`${payload}\n`);
  };
}

export const log = createLogger();

export function createJobRun(
  job: string,
  now: () => number = Date.now,
  createId: () => string = randomUUID,
): JobRun {
  return { job, jobRunId: createId(), startedAt: now() };
}
