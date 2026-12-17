/**
 * A fixed-window limiter in memory. This service is one process, so unlike
 * the site's serverless instances it sees every request of a device.
 */
export function createLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
) {
  const windows = new Map<string, { count: number; start: number }>();

  function allow(key: string): { allowed: boolean } {
    const at = now();
    const current = windows.get(key);
    if (!current || at - current.start >= windowMs) {
      windows.set(key, { count: 1, start: at });
      return { allowed: true };
    }
    current.count++;
    return { allowed: current.count <= limit };
  }

  /** Drops finished windows so the map does not grow with every device. */
  function sweep() {
    const at = now();
    for (const [key, current] of windows) {
      if (at - current.start >= windowMs) windows.delete(key);
    }
  }

  return { allow, sweep, size: () => windows.size };
}
