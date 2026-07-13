import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/node";

type LogLevel = "info" | "warn" | "error";
type Attributes = Record<string, unknown>;
type MonitorConfig = NonNullable<Parameters<typeof Sentry.captureCheckIn>[1]>;

function serializeError(error: unknown) {
  if (!(error instanceof Error)) return error;
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
}

export function log(
  level: LogLevel,
  event: string,
  attributes: Attributes = {},
) {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    service: "cron",
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    release: process.env.SENTRY_RELEASE,
    event,
    ...attributes,
    ...(attributes.error ? { error: serializeError(attributes.error) } : {}),
  });

  const stream = level === "info" ? process.stdout : process.stderr;
  stream.write(`${payload}\n`);

  const sentryAttributes = Object.fromEntries(
    Object.entries(attributes)
      .filter(([, value]) =>
        ["string", "number", "boolean"].includes(typeof value),
      )
      .map(([key, value]) => [key, value as string | number | boolean]),
  );
  Sentry.logger[level](event, sentryAttributes);
}

export function createJobRun(job: string) {
  return { job, jobRunId: randomUUID(), startedAt: Date.now() };
}

export function monitorConfig(job: string): MonitorConfig | undefined {
  if (job === "seed") {
    return {
      schedule: { type: "crontab", value: "0 */6 * * *" },
      checkinMargin: 10,
      maxRuntime: 180,
      timezone: "America/Sao_Paulo",
      failureIssueThreshold: 1,
      recoveryThreshold: 1,
      isolateTrace: true,
    };
  }

  if (job === "cleanup") {
    return {
      schedule: { type: "crontab", value: "0 3 * * 0" },
      checkinMargin: 10,
      maxRuntime: 60,
      timezone: "America/Sao_Paulo",
      failureIssueThreshold: 1,
      recoveryThreshold: 1,
      isolateTrace: true,
    };
  }

  return undefined;
}
