import type { CronResult, LogRecord } from "./observability";

type ShutdownPostHog = {
  capture: (event: string, properties: Record<string, unknown>) => void;
  flush: () => Promise<void>;
};

export type ActiveJob = {
  job: string;
  jobRunId: string;
  startedAt: number;
};

type ShutdownProcess = {
  on: (event: NodeJS.Signals, listener: () => void) => unknown;
  exit: (code: number) => void;
};

const SIGNAL_EXIT_CODES: Record<string, number> = {
  SIGINT: 130,
  SIGTERM: 143,
};

let activeJob: ActiveJob | null = null;
let shuttingDown = false;

export function setActiveJob(job: ActiveJob): void {
  activeJob = job;
}

export function clearActiveJob(jobRunId: string): void {
  if (activeJob?.jobRunId === jobRunId) activeJob = null;
}

export function getActiveJob(): ActiveJob | null {
  return activeJob;
}

/** Test helper: forget the in-flight job and the in-progress shutdown. */
export function resetShutdownState(): void {
  activeJob = null;
  shuttingDown = false;
}

async function flushWithTimeout(
  posthog: ShutdownPostHog | undefined,
  timeoutMs: number,
): Promise<void> {
  if (!posthog) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      posthog.flush(),
      new Promise<void>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("PostHog flush timed out")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function handleShutdownSignal(
  signal: NodeJS.Signals,
  options: {
    log: (record: LogRecord) => void;
    posthog?: ShutdownPostHog;
    now?: () => number;
    exit?: (code: number) => void;
    flushTimeoutMs?: number;
  },
): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  const now = options.now ?? Date.now;
  const current = activeJob;
  if (current) {
    const durationMs = Math.max(0, now() - current.startedAt);
    const result: CronResult = "interrupted";
    options.log({
      job: current.job,
      jobRunId: current.jobRunId,
      startedAt: current.startedAt,
      level: "error",
      event: "cron.job.interrupted",
      result,
      durationMs,
      details: { signal },
    });
    options.posthog?.capture("cron_job_interrupted", {
      job: current.job,
      jobRunId: current.jobRunId,
      result,
      durationMs,
      signal,
    });
  }

  try {
    await flushWithTimeout(options.posthog, options.flushTimeoutMs ?? 5_000);
  } catch (error) {
    console.error("PostHog flush failed during shutdown", error);
  }

  const exit = options.exit ?? ((code: number) => process.exit(code));
  exit(SIGNAL_EXIT_CODES[signal] ?? 1);
}

export function installShutdownHandlers(options: {
  log: (record: LogRecord) => void;
  posthog?: ShutdownPostHog;
  processLike?: ShutdownProcess;
  signals?: NodeJS.Signals[];
}): void {
  const processLike = options.processLike ?? process;
  const signals = options.signals ?? ["SIGTERM", "SIGINT"];
  for (const signal of signals) {
    processLike.on(signal, () => {
      void handleShutdownSignal(signal, {
        log: options.log,
        posthog: options.posthog,
        exit: (code) => processLike.exit(code),
      });
    });
  }
}
