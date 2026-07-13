import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLogger, type LogRecord } from "./observability";
import { executeCommand, type RunnerDependencies } from "./runner";

function createHarness(
  jobs: Partial<RunnerDependencies["jobs"]> = {},
): RunnerDependencies & {
  logs: LogRecord[];
  checkIns: Array<Record<string, unknown>>;
  exceptions: Array<{ error: unknown; context: unknown }>;
  messages: Array<{ message: string; context: unknown }>;
  flushes: number[];
} {
  const logs: LogRecord[] = [];
  const checkIns: Array<Record<string, unknown>> = [];
  const exceptions: Array<{ error: unknown; context: unknown }> = [];
  const messages: Array<{ message: string; context: unknown }> = [];
  const flushes: number[] = [];
  let id = 0;
  let now = 1_000;

  return {
    jobs: {
      seed: async () => ({ success: true }),
      cleanup: async () => ({ success: true }),
      ...jobs,
    },
    log: (record) => logs.push(record),
    sentry: {
      captureCheckIn: (checkIn) => {
        checkIns.push(checkIn as unknown as Record<string, unknown>);
        return `check-in-${checkIns.length}`;
      },
      captureException: (error, context) => {
        exceptions.push({ error, context });
        return "exception-event-id";
      },
      captureMessage: (message, context) => {
        messages.push({ message, context });
        return "message-event-id";
      },
      flush: async (timeoutMs) => {
        flushes.push(timeoutMs ?? 0);
        return true;
      },
    },
    now: () => {
      now += 25;
      return now;
    },
    createId: () => `run-${++id}`,
    logs,
    checkIns,
    exceptions,
    messages,
    flushes,
  };
}

describe("cron runner", () => {
  it("finishes a successful job with coherent logs, check-ins and exit code", async () => {
    const harness = createHarness();

    assert.equal(await executeCommand("seed", harness), 0);
    assert.deepEqual(
      harness.checkIns.map(({ monitorSlug, status }) => ({
        monitorSlug,
        status,
      })),
      [
        { monitorSlug: "tibiarise-seed", status: "in_progress" },
        { monitorSlug: "tibiarise-seed", status: "ok" },
      ],
    );
    assert.equal(harness.logs.at(-1)?.result, "success");
    assert.equal(harness.logs.at(-1)?.durationMs, 25);
    assert.deepEqual(harness.flushes, [2_000]);
  });

  it("records a returned failure as an operational event", async () => {
    const harness = createHarness({
      seed: async () => ({ success: false, reason: "upstream unavailable" }),
    });

    assert.equal(await executeCommand("seed", harness), 1);
    assert.equal(harness.logs.at(-1)?.result, "returned_failure");
    assert.equal(harness.messages.length, 1);
    assert.equal(harness.checkIns.at(-1)?.status, "error");
    assert.equal(harness.exceptions.length, 0);
  });

  it("treats partial ingestion as a failed operational result", async () => {
    const harness = createHarness({
      seed: async () => ({
        success: true,
        stats: { worldsPartial: 2, worldsFailed: 0 },
      }),
    });

    assert.equal(await executeCommand("seed", harness), 1);
    assert.equal(harness.logs.at(-1)?.result, "partial_failure");
    assert.equal(harness.checkIns.at(-1)?.status, "error");
  });

  it("captures thrown exceptions with job correlation", async () => {
    const failure = new Error("job exploded");
    const harness = createHarness({
      cleanup: async () => {
        throw failure;
      },
    });

    assert.equal(await executeCommand("cleanup", harness), 1);
    assert.equal(harness.logs.at(-1)?.result, "exception");
    assert.equal(harness.exceptions[0]?.error, failure);
    const context = harness.exceptions[0]?.context as
      | { tags: object }
      | undefined;
    assert.ok(context);
    assert.deepEqual(context.tags, {
      job: "cleanup",
      jobRunId: "run-1",
      result: "exception",
    });
    assert.equal(harness.checkIns.at(-1)?.status, "error");
  });

  it("rejects unknown commands before creating check-ins", async () => {
    const harness = createHarness();

    assert.equal(await executeCommand("unknown", harness), 1);
    assert.equal(harness.logs[0]?.result, "invalid_command");
    assert.equal(harness.checkIns.length, 0);
    assert.equal(harness.exceptions.length, 1);
    assert.deepEqual(harness.flushes, [2_000]);
  });

  it("runs all concrete jobs without creating a synthetic all monitor", async () => {
    const harness = createHarness();

    assert.equal(await executeCommand("all", harness), 0);
    const startedMonitors = harness.checkIns
      .filter(({ status }) => status === "in_progress")
      .map(({ monitorSlug }) => monitorSlug)
      .sort();
    assert.deepEqual(startedMonitors, ["tibiarise-cleanup", "tibiarise-seed"]);
    assert.equal(
      harness.checkIns.some(
        ({ monitorSlug }) => monitorSlug === "tibiarise-all",
      ),
      false,
    );
    assert.deepEqual(
      harness.logs
        .filter(({ event }) => event === "cron.job.completed")
        .map(({ job, jobRunId }) => ({ job, jobRunId }))
        .sort((left, right) => left.job.localeCompare(right.job)),
      [
        { job: "cleanup", jobRunId: "run-2" },
        { job: "seed", jobRunId: "run-1" },
      ],
    );
  });
});

describe("cron JSON logger", () => {
  it("writes the stable schema and serializes errors without leaking objects", () => {
    const stdout: string[] = [];
    const stderr: string[] = [];
    const logger = createLogger({
      stdout: { write: (chunk) => stdout.push(chunk) },
      stderr: { write: (chunk) => stderr.push(chunk) },
      now: () => new Date("2026-07-13T12:00:00.000Z"),
      environment: {},
    });

    logger({
      job: "seed",
      jobRunId: "run-1",
      startedAt: 100,
      level: "error",
      event: "cron.job.failed",
      result: "exception",
      durationMs: 50,
      error: new Error("safe failure"),
    });

    assert.equal(stdout.length, 0);
    assert.equal(stderr.length, 1);
    const payload = JSON.parse(stderr[0] ?? "{}");
    assert.deepEqual(
      {
        timestamp: payload.timestamp,
        level: payload.level,
        service: payload.service,
        environment: payload.environment,
        release: payload.release,
        event: payload.event,
        job: payload.job,
        jobRunId: payload.jobRunId,
        result: payload.result,
        durationMs: payload.durationMs,
      },
      {
        timestamp: "2026-07-13T12:00:00.000Z",
        level: "error",
        service: "cron",
        environment: null,
        release: null,
        event: "cron.job.failed",
        job: "seed",
        jobRunId: "run-1",
        result: "exception",
        durationMs: 50,
      },
    );
    assert.equal(payload.error.message, "safe failure");
  });
});
