export interface RetryableHttpErrorOptions {
  status: number;
  statusText: string;
  retryAfter?: string | null;
}

export class HttpResponseError extends Error {
  readonly status: number;
  readonly retryAfter?: string | null;

  constructor(options: RetryableHttpErrorOptions) {
    super(`HTTP ${options.status}: ${options.statusText}`);
    this.name = "HttpResponseError";
    this.status = options.status;
    this.retryAfter = options.retryAfter;
  }
}

export function isRetryableRequestError(error: unknown): boolean {
  if (!(error instanceof HttpResponseError)) return true;
  return error.status === 408 || error.status === 429 || error.status >= 500;
}

export function retryAfterMilliseconds(
  value: string | null | undefined,
  now = Date.now(),
): number | undefined {
  if (!value) return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;

  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}

export function retryDelayMilliseconds(input: {
  attempt: number;
  baseDelayMs: number;
  maxDelayMs: number;
  retryAfter?: string | null;
  random?: () => number;
}): number {
  const retryAfter = retryAfterMilliseconds(input.retryAfter);
  if (retryAfter !== undefined) return Math.min(retryAfter, input.maxDelayMs);

  const ceiling = Math.min(
    input.baseDelayMs * Math.pow(2, input.attempt),
    input.maxDelayMs,
  );
  return Math.floor((input.random ?? Math.random)() * ceiling);
}

export class RequestScheduler {
  private active = 0;
  private readonly queue: Array<() => void> = [];
  private nextStartAt = 0;

  constructor(
    private readonly concurrency: number,
    private readonly minimumIntervalMs: number,
  ) {
    if (concurrency < 1) throw new Error("Request concurrency must be at least 1");
  }

  private async acquire(): Promise<void> {
    if (this.active >= this.concurrency) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;

    const now = Date.now();
    const startAt = Math.max(now, this.nextStartAt);
    this.nextStartAt = startAt + this.minimumIntervalMs;
    const delay = startAt - now;
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  }

  private release(): void {
    this.active--;
    this.queue.shift()?.();
  }

  async run<T>(request: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await request();
    } finally {
      this.release();
    }
  }
}
