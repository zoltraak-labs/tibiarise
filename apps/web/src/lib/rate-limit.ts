import { prisma } from "@/lib/db";

export type RateLimitResult = { allowed: boolean; remaining: number };

const localBuckets = new Map<string, { count: number; timestamp: number }>();

/**
 * Per-instance limiter. Each serverless instance keeps its own counters, so
 * the real limit is `limit` times the number of warm instances. Use it only
 * for cheap, high-frequency endpoints where a database write per request
 * would cost more than the abuse it prevents.
 */
export function rateLimitLocal(
  key: string,
  limit = 10,
  windowMs = 60000,
): RateLimitResult {
  const now = Date.now();
  const record = localBuckets.get(key);

  if (!record || now - record.timestamp > windowMs) {
    localBuckets.set(key, { count: 1, timestamp: now });
    return { allowed: true, remaining: limit - 1 };
  }

  if (record.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  record.count++;
  return { allowed: true, remaining: limit - record.count };
}

/**
 * Fixed-window limiter shared by every instance through Postgres. One atomic
 * upsert per call: the window restarts when it has expired, otherwise the
 * counter grows. Fails open, so a database hiccup never locks users out.
 */
export async function rateLimit(
  key: string,
  limit = 10,
  windowMs = 60000,
): Promise<RateLimitResult> {
  try {
    const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimitBucket" ("key", "count", "windowStart")
      VALUES (${key}, 1, now())
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."windowStart" < now() - make_interval(secs => ${windowSeconds})
          THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "windowStart" = CASE
          WHEN "RateLimitBucket"."windowStart" < now() - make_interval(secs => ${windowSeconds})
          THEN now()
          ELSE "RateLimitBucket"."windowStart"
        END
      RETURNING "count"
    `;
    const count = Number(rows[0]?.count ?? 1);
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  } catch (error) {
    console.error("Rate limit check failed, allowing request", error);
    return { allowed: true, remaining: limit };
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}
