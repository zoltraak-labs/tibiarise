import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LogRecord } from "./observability";
import {
  type ConcreteJob,
  executeCommand,
  type JobLock,
  type JobResult,
  type RunnerDependencies,
} from "./runner";

function createHarness(
  acquireLock: JobLock,
  jobs: Partial<RunnerDependencies["jobs"]> = {},
): RunnerDependencies & { logs: LogRecord[] } {
  const logs: LogRecord[] = [];
  let id = 0;
  let now = 1_000;
  const ok = async (): Promise<JobResult> => ({ success: true });
  return {
    jobs: {
      seed: ok,
      rankings: ok,
      achievements: ok,
      "pet-feed": ok,
      cleanup: ok,
      ownership: ok,
      renames: ok,
      backfill: ok,
      "merge-duplicates": ok,
      snapshot: ok,
      "weekly-recap": ok,
      ...jobs,
    },
    acquireLock,
    log: (record) => logs.push(record),
    now: () => {
      now += 25;
      return now;
    },
    createId: () => `run-${++id}`,
    logs,
  };
}

describe("cron runner job lock", () => {
  it("runs the job and releases the lock afterwards", async () => {
    const calls: string[] = [];
    const harness = createHarness(
      async (job: ConcreteJob) => {
        calls.push(`lock:${job}`);
        return async () => {
          calls.push("release");
        };
      },
      {
        cleanup: async () => {
          calls.push("job");
          return { success: true };
        },
      },
    );
    assert.equal(await executeCommand("cleanup", harness), 0);
    assert.deepEqual(calls, ["lock:cleanup", "job", "release"]);
  });

  it("skips with exit 0 when another run holds the lock", async () => {
    let ran = false;
    const harness = createHarness(async () => null, {
      cleanup: async () => {
        ran = true;
        return { success: true };
      },
    });
    assert.equal(await executeCommand("cleanup", harness), 0);
    assert.equal(ran, false);
    assert.equal(harness.logs.length, 1);
    assert.equal(harness.logs[0].event, "cron.job.skipped");
    assert.deepEqual(harness.logs[0].details, {
      reason: "skipped: already running",
    });
  });

  it("does not chain rankings, achievements and pet-feed when seed is skipped", async () => {
    const ran: string[] = [];
    const track = (name: string) => async (): Promise<JobResult> => {
      ran.push(name);
      return { success: true };
    };
    const harness = createHarness(async () => null, {
      seed: track("seed"),
      rankings: track("rankings"),
      achievements: track("achievements"),
      "pet-feed": track("pet-feed"),
    });
    assert.equal(await executeCommand("seed", harness), 0);
    assert.deepEqual(ran, []);
    assert.equal(harness.logs.length, 1);
    assert.deepEqual(harness.logs[0].details, {
      reason: "skipped: already running",
      chainSkipped: ["rankings", "achievements", "pet-feed"],
    });
  });

  it("locks rankings on its own and still runs the rest when it is held", async () => {
    const ran: string[] = [];
    const track = (name: string) => async (): Promise<JobResult> => {
      ran.push(name);
      return { success: true };
    };
    const harness = createHarness(
      async (job) => (job === "rankings" ? null : async () => {}),
      {
        seed: track("seed"),
        rankings: track("rankings"),
        achievements: track("achievements"),
        "pet-feed": track("pet-feed"),
      },
    );
    assert.equal(await executeCommand("seed", harness), 0);
    assert.deepEqual(ran, ["seed", "achievements", "pet-feed"]);
  });

  it("releases the lock when the job throws", async () => {
    let released = false;
    const harness = createHarness(
      async () => async () => {
        released = true;
      },
      {
        cleanup: async () => {
          throw new Error("boom");
        },
      },
    );
    assert.equal(await executeCommand("cleanup", harness), 1);
    assert.equal(released, true);
  });

  it("fails the run when the lock cannot be taken", async () => {
    const harness = createHarness(async () => {
      throw new Error("db down");
    });
    assert.equal(await executeCommand("cleanup", harness), 1);
    assert.equal(harness.logs[0].event, "cron.job.failed");
  });
});
