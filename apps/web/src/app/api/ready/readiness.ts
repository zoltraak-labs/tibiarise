export type ReadinessResult =
  | { status: "ready"; database: "ok"; latencyMs: number }
  | { status: "not_ready"; database: "unavailable" };

type Timer = ReturnType<typeof setTimeout>;

export type ReadinessDependencies = {
  query: () => Promise<unknown>;
  now?: () => number;
  timeoutMs?: number;
  setTimer?: (callback: () => void, timeoutMs: number) => Timer;
  clearTimer?: (timer: Timer) => void;
};

export async function probeReadiness({
  query,
  now = Date.now,
  timeoutMs = 2_000,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}: ReadinessDependencies): Promise<ReadinessResult> {
  const startedAt = now();
  let timer: Timer | undefined;

  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimer(
        () => reject(new Error("Database readiness timeout")),
        timeoutMs,
      );
    });

    await Promise.race([query(), timeout]);

    return {
      status: "ready",
      database: "ok",
      latencyMs: Math.max(0, now() - startedAt),
    };
  } catch {
    return { status: "not_ready", database: "unavailable" };
  } finally {
    if (timer !== undefined) clearTimer(timer);
  }
}

export function readinessResponse(result: ReadinessResult): Response {
  return Response.json(result, {
    status: result.status === "ready" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
