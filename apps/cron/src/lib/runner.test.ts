import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLogger, type LogRecord } from "./observability";
import {
  executeCommand,
  parseBerlinHours,
  type RunnerDependencies,
} from "./runner";

function createHarness(
  jobs: Partial<RunnerDependencies["jobs"]> = {},
): RunnerDependencies & { logs: LogRecord[] } {
  const logs: LogRecord[] = [];
  let id = 0;
  let now = 1_000;

  return {
    jobs: {
      seed: async () => ({ success: true }),
      rankings: async () => ({ success: true }),
      achievements: async () => ({ success: true }),
      "pet-feed": async () => ({ success: true }),
      cleanup: async () => ({ success: true }),
      ownership: async () => ({ success: true }),
      renames: async () => ({ success: true }),
      backfill: async () => ({ success: true }),
      "merge-duplicates": async () => ({ success: true }),
      snapshot: async () => ({ success: true }),
      "weekly-recap": async () => ({ success: true }),
      ...jobs,
    },
    log: (record) => logs.push(record),
    now: () => {
      now += 25;
      return now;
    },
    createId: () => `run-${++id}`,
    logs,
  };
}

describe("cron runner", () => {
  it("sends lifecycle events and exceptions to PostHog", async () => {
    const failure = new Error("job exploded");
    const events: string[] = [];
    const exceptions: unknown[] = [];
    let flushes = 0;
    const harness = {
      ...createHarness({
        cleanup: async () => {
          throw failure;
        },
      }),
      posthog: {
        capture: (event: string) => events.push(event),
        captureException: (error: unknown) => exceptions.push(error),
        flush: async () => {
          flushes += 1;
        },
      },
    };

    assert.equal(await executeCommand("cleanup", harness), 1);
    assert.deepEqual(events, ["cron_job_started"]);
    assert.deepEqual(exceptions, [failure]);
    assert.equal(flushes, 1);
  });

  it("finishes a successful job with coherent logs and exit code", async () => {
    const harness = createHarness();

    assert.equal(await executeCommand("seed", harness), 0);
    assert.deepEqual(
      harness.logs.map(({ event, result }) => ({ event, result })),
      [
        { event: "cron.job.started", result: "started" },
        { event: "cron.job.completed", result: "success" },
        // Seed hands over to the rankings, the achievements job, then the pet feed.
        { event: "cron.job.started", result: "started" },
        { event: "cron.job.completed", result: "success" },
        { event: "cron.job.started", result: "started" },
        { event: "cron.job.completed", result: "success" },
        { event: "cron.job.started", result: "started" },
        { event: "cron.job.completed", result: "success" },
      ],
    );
    assert.equal(harness.logs.at(-1)?.durationMs, 25);
  });

  it("records returned and partial failures as operational events", async () => {
    const returnedFailure = createHarness({
      seed: async () => ({ success: false, reason: "upstream unavailable" }),
    });
    const partialFailure = createHarness({
      seed: async () => ({
        success: true,
        stats: { worldsPartial: 2, worldsFailed: 0 },
      }),
    });

    assert.equal(await executeCommand("seed", returnedFailure), 1);
    assert.equal(returnedFailure.logs.at(-1)?.result, "returned_failure");
    assert.equal(await executeCommand("seed", partialFailure), 1);
    assert.equal(
      partialFailure.logs.find(
        ({ job, result }) => job === "seed" && result === "partial_failure",
      )?.result,
      "partial_failure",
    );
  });

  it("enriches the failure event with world stats and the schedule label", async () => {
    const captures: Array<{
      event: string;
      properties: Record<string, unknown>;
    }> = [];
    const harness = {
      ...createHarness({
        seed: async () => ({
          success: true,
          stats: { worldsPartial: 2, worldsFailed: 0, failedPagesCount: 3 },
        }),
      }),
      scheduleLabel: "seed-05:00",
      posthog: {
        capture: (event: string, properties: Record<string, unknown>) =>
          captures.push({ event, properties }),
        captureException: () => {},
        flush: async () => {},
      },
    };

    assert.equal(await executeCommand("seed", harness), 1);
    const failure = captures.find((c) => c.event === "cron_job_failed");
    assert.ok(failure);
    assert.equal(failure.properties.result, "partial_failure");
    assert.equal(failure.properties.worldsPartial, 2);
    assert.equal(failure.properties.failedPagesCount, 3);
    assert.equal(failure.properties.schedule, "seed-05:00");
    const started = captures.find((c) => c.event === "cron_job_started");
    assert.equal(started?.properties.schedule, "seed-05:00");
  });

  it("records thrown exceptions and invalid commands in structured logs", async () => {
    const failure = new Error("job exploded");
    const exceptionHarness = createHarness({
      cleanup: async () => {
        throw failure;
      },
    });
    const invalidHarness = createHarness();

    assert.equal(await executeCommand("cleanup", exceptionHarness), 1);
    assert.equal(exceptionHarness.logs.at(-1)?.result, "exception");
    assert.equal(exceptionHarness.logs.at(-1)?.error, failure);
    assert.equal(await executeCommand("unknown", invalidHarness), 1);
    assert.equal(invalidHarness.logs[0]?.result, "invalid_command");
  });

  it("skips a run outside its Berlin hours without telling PostHog", async () => {
    let ran = 0;
    const events: string[] = [];
    const harness = {
      ...createHarness({
        seed: async () => {
          ran += 1;
          return { success: true };
        },
      }),
      // 09:50 UTC is 10:50 in Berlin in winter (CET).
      now: () => Date.parse("2026-10-28T09:50:00Z"),
      berlinHours: [1, 4, 7, 13],
      posthog: {
        capture: (event: string) => events.push(event),
        captureException: () => {},
        flush: async () => {},
      },
    };

    assert.equal(await executeCommand("seed", harness), 0);
    assert.equal(ran, 0);
    assert.deepEqual(events, []);
    assert.equal(harness.logs.length, 1);
    assert.equal(harness.logs[0].event, "cron.job.skipped");
    assert.deepEqual(harness.logs[0].details, {
      berlinHour: 10,
      berlinHours: [1, 4, 7, 13],
    });
  });

  it("runs in its Berlin hour in both winter and summer time", async () => {
    // 10:50 Berlin is 09:50 UTC in winter and 08:50 UTC in summer.
    for (const instant of ["2026-10-28T09:50:00Z", "2026-07-01T08:50:00Z"]) {
      let ran = 0;
      const harness = {
        ...createHarness({
          seed: async () => {
            ran += 1;
            return { success: true };
          },
        }),
        now: () => Date.parse(instant),
        berlinHours: [10],
      };
      assert.equal(await executeCommand("seed", harness), 0);
      assert.equal(ran, 1, instant);
    }
  });

  it("parses --berlin-hours and rejects bad hours", () => {
    assert.equal(parseBerlinHours([]), undefined);
    assert.deepEqual(parseBerlinHours(["--berlin-hours=1,4, 22"]), [1, 4, 22]);
    assert.throws(() => parseBerlinHours(["--berlin-hours=24"]));
    assert.throws(() => parseBerlinHours(["--berlin-hours="]));
    assert.throws(() => parseBerlinHours(["--berlin-hours=1,x"]));
  });

  it("skips achievements when the seed fails", async () => {
    const harness = createHarness({
      seed: async () => ({ success: false }),
    });

    assert.equal(await executeCommand("seed", harness), 1);
    assert.ok(harness.logs.every(({ job }) => job === "seed"));
  });

  it("rebuilds rankings after a small partial seed failure", async () => {
    const harness = createHarness({
      seed: async () => ({
        success: true,
        stats: { worldsPartial: 6, worldsFailed: 0, failedPagesCount: 9 },
      }),
    });

    assert.equal(await executeCommand("seed", harness), 1);
    assert.deepEqual(
      harness.logs
        .filter(({ event }) => event === "cron.job.completed")
        .map(({ job }) => job),
      ["rankings", "achievements", "pet-feed"],
    );
    assert.equal(
      harness.logs.find(({ job }) => job === "seed")?.event,
      "cron.job.started",
    );
    assert.ok(
      harness.logs.some(
        ({ job, result }) => job === "seed" && result === "partial_failure",
      ),
    );
  });

  it("still skips the chain when the partial seed failure is just over the limit", async () => {
    const tooManyWorlds = createHarness({
      seed: async () => ({
        success: true,
        stats: { worldsPartial: 7, worldsFailed: 0, failedPagesCount: 9 },
      }),
    });
    const tooManyPages = createHarness({
      seed: async () => ({
        success: true,
        stats: { worldsPartial: 6, worldsFailed: 0, failedPagesCount: 10 },
      }),
    });
    const wholeWorldFailed = createHarness({
      seed: async () => ({
        success: false,
        stats: { worldsPartial: 1, worldsFailed: 1, failedPagesCount: 21 },
      }),
    });

    assert.equal(await executeCommand("seed", tooManyWorlds), 1);
    assert.ok(tooManyWorlds.logs.every(({ job }) => job === "seed"));
    assert.equal(await executeCommand("seed", tooManyPages), 1);
    assert.ok(tooManyPages.logs.every(({ job }) => job === "seed"));
    assert.equal(await executeCommand("seed", wholeWorldFailed), 1);
    assert.ok(wholeWorldFailed.logs.every(({ job }) => job === "seed"));
  });

  it("records partial worlds and HTTP failures on the seed failure event", async () => {
    const captures: Array<{
      event: string;
      properties: Record<string, unknown>;
    }> = [];
    const harness = {
      ...createHarness({
        seed: async () => ({
          success: true,
          stats: { worldsPartial: 2, worldsFailed: 0, failedPagesCount: 3 },
          partialWorlds: ["Antica", "Secura"],
          failedWorlds: [],
          pageFailures: [
            { world: "Antica", page: 4, kind: "http", status: 502 },
            { world: "Secura", page: 1, kind: "timeout" },
          ],
        }),
      }),
      posthog: {
        capture: (event: string, properties: Record<string, unknown>) =>
          captures.push({ event, properties }),
        captureException: () => {},
        flush: async () => {},
      },
    };

    assert.equal(await executeCommand("seed", harness), 1);
    const failure = captures.find((c) => c.event === "cron_job_failed");
    assert.ok(failure);
    assert.deepEqual(failure.properties.partialWorlds, ["Antica", "Secura"]);
    assert.deepEqual(failure.properties.pageFailures, [
      { world: "Antica", page: 4, kind: "http", status: 502 },
      { world: "Secura", page: 1, kind: "timeout" },
    ]);
  });

  it("records when the seed used worlds stored in the database", async () => {
    const captures: Array<{
      event: string;
      properties: Record<string, unknown>;
    }> = [];
    const harness = {
      ...createHarness({
        seed: async () => ({
          success: true,
          worldsFallback: true,
          worldsSource: "database",
          worldsApiError: { kind: "timeout" },
        }),
      }),
      posthog: {
        capture: (event: string, properties: Record<string, unknown>) =>
          captures.push({ event, properties }),
        captureException: () => {},
        flush: async () => {},
      },
    };

    assert.equal(await executeCommand("seed", harness), 0);
    const fallback = captures.find(
      (c) => c.event === "cron_seed_worlds_fallback",
    );
    assert.ok(fallback);
    assert.equal(fallback.properties.worldsSource, "database");
    assert.deepEqual(fallback.properties.worldsApiError, { kind: "timeout" });
    assert.ok(
      harness.logs.some(({ event }) => event === "cron.seed.worlds_fallback"),
    );
  });

  it("runs all concrete jobs without a synthetic job", async () => {
    const harness = createHarness();

    assert.equal(await executeCommand("all", harness), 0);
    assert.deepEqual(
      harness.logs
        .filter(({ event }) => event === "cron.job.completed")
        .map(({ job, jobRunId }) => ({ job, jobRunId }))
        .sort((left, right) => left.job.localeCompare(right.job)),
      [
        { job: "achievements", jobRunId: "run-3" },
        { job: "cleanup", jobRunId: "run-5" },
        { job: "pet-feed", jobRunId: "run-4" },
        { job: "rankings", jobRunId: "run-2" },
        { job: "seed", jobRunId: "run-1" },
      ],
    );
  });

  it("keeps going after a failed ranking rebuild but fails the command", async () => {
    const harness = createHarness({
      rankings: async () => ({ success: false }),
    });

    assert.equal(await executeCommand("seed", harness), 1);
    const completed = harness.logs
      .filter(({ event }) => event === "cron.job.completed")
      .map(({ job }) => job);
    assert.deepEqual(completed, ["seed", "achievements", "pet-feed"]);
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
