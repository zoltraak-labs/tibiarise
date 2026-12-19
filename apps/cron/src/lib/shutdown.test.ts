import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { LogRecord } from "./observability";
import {
  clearActiveJob,
  handleShutdownSignal,
  installShutdownHandlers,
  resetShutdownState,
  setActiveJob,
} from "./shutdown";

afterEach(() => {
  resetShutdownState();
});

describe("cron shutdown", () => {
  it("records the in-flight job, flushes PostHog and exits on SIGTERM", async () => {
    const logs: LogRecord[] = [];
    const captures: Array<{
      event: string;
      properties: Record<string, unknown>;
    }> = [];
    let flushes = 0;
    let exitCode: number | undefined;

    setActiveJob({ job: "seed", jobRunId: "run-9", startedAt: 1_000 });
    await handleShutdownSignal("SIGTERM", {
      log: (record) => logs.push(record),
      now: () => 1_250,
      posthog: {
        capture: (event, properties) => captures.push({ event, properties }),
        flush: async () => {
          flushes += 1;
        },
      },
      exit: (code) => {
        exitCode = code;
      },
    });

    assert.equal(logs[0]?.event, "cron.job.interrupted");
    assert.equal(logs[0]?.result, "interrupted");
    assert.equal(logs[0]?.job, "seed");
    assert.equal(logs[0]?.jobRunId, "run-9");
    assert.equal(logs[0]?.durationMs, 250);
    assert.deepEqual(captures, [
      {
        event: "cron_job_interrupted",
        properties: {
          job: "seed",
          jobRunId: "run-9",
          result: "interrupted",
          durationMs: 250,
          signal: "SIGTERM",
        },
      },
    ]);
    assert.equal(flushes, 1);
    assert.equal(exitCode, 143);
  });

  it("records SIGINT the same way and exits with 130", async () => {
    let exitCode: number | undefined;
    setActiveJob({ job: "cleanup", jobRunId: "run-2", startedAt: 10 });
    await handleShutdownSignal("SIGINT", {
      log: () => {},
      now: () => 20,
      posthog: {
        capture: () => {},
        flush: async () => {},
      },
      exit: (code) => {
        exitCode = code;
      },
    });
    assert.equal(exitCode, 130);
  });

  it("still flushes and exits when no job is running", async () => {
    const events: string[] = [];
    let flushes = 0;
    let exitCode: number | undefined;
    await handleShutdownSignal("SIGTERM", {
      log: () => {},
      posthog: {
        capture: (event) => events.push(event),
        flush: async () => {
          flushes += 1;
        },
      },
      exit: (code) => {
        exitCode = code;
      },
    });
    assert.deepEqual(events, []);
    assert.equal(flushes, 1);
    assert.equal(exitCode, 143);
  });

  it("exits even when the PostHog flush hangs", async () => {
    let exitCode: number | undefined;
    setActiveJob({ job: "seed", jobRunId: "run-1", startedAt: 0 });
    await handleShutdownSignal("SIGTERM", {
      log: () => {},
      posthog: {
        capture: () => {},
        flush: () => new Promise(() => {}),
      },
      flushTimeoutMs: 20,
      exit: (code) => {
        exitCode = code;
      },
    });
    assert.equal(exitCode, 143);
  });

  it("installs SIGTERM and SIGINT listeners", async () => {
    const listeners = new Map<string, () => void>();
    let exitCode: number | undefined;
    installShutdownHandlers({
      log: () => {},
      processLike: {
        on: (event, listener) => {
          listeners.set(event, listener);
        },
        exit: (code) => {
          exitCode = code;
        },
      },
    });
    assert.deepEqual([...listeners.keys()].sort(), ["SIGINT", "SIGTERM"]);
    listeners.get("SIGTERM")?.();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(exitCode, 143);
  });

  it("clears only the matching active job", () => {
    setActiveJob({ job: "seed", jobRunId: "run-1", startedAt: 0 });
    clearActiveJob("other");
    clearActiveJob("run-1");
  });
});
