# Performance Optimization — TibiaRise (Option B)

**Date:** 2026-05-25  
**Status:** Approved  
**Scope:** DB indexes, query rewrite, caching, middleware

---

## Context

Production slowness reported across all features, worst on world leaderboards. Root cause analysis identified four compounding issues: missing DB indexes, an N+1 query pattern in the leaderboard endpoint, no caching on hot paths, and unnecessary session lookups on public pages.

DB is currently thousands of characters and daily experience rows, growing toward millions.

---

## Section 1 — Database Indexes

No explicit indexes exist in the Prisma schema. All queries do full sequential scans.

Add the following via a single Prisma migration (`prisma migrate dev`):

| Table | Index fields | Type | Reason |
|---|---|---|---|
| `DailyExperience` | `characterId` | Single | Used in every query — join, where, distinct |
| `DailyExperience` | `(characterId, createdAt)` | Composite | Covers start/end exp LATERAL lookups |
| `DailyExperience` | `date` | Single | Covers LIKE prefix queries in `getHomeStats` |
| `Character` | `world` | Single | World leaderboard filters every request |
| `Character` | `userId` | Single | Dashboard `findMany WHERE userId` |
| `ProfitEntry` | `characterId` | Single | Profit history joins |
| `ProfitEntry` | `createdAt` | Single | `orderBy createdAt DESC` in home stats |

All `@@index` additions — no data changes, no downtime. PostgreSQL builds indexes without locking writes.

### Prisma schema changes

```prisma
model DailyExperience {
  // ...existing fields unchanged...
  @@index([characterId])
  @@index([characterId, createdAt])
  @@index([date])
}

model Character {
  // ...existing fields unchanged...
  @@index([world])
  @@index([userId])
}

model ProfitEntry {
  // ...existing fields unchanged...
  @@index([characterId])
  @@index([createdAt])
}
```

---

## Section 2 — Rewrite `calculateExperienceGains`

**File:** `apps/web/src/app/api/experience-by-world/[...params]/route.ts`

### Current problem

The function runs 3 separate queries:
1. Fetch all characters for a world (returns potentially thousands of IDs)
2. `DailyExperience` WHERE `characterId IN (thousands of ids)` + `createdAt >= start`, with `distinct`
3. `DailyExperience` WHERE `characterId IN (thousands of ids)` + `createdAt <= end`, with `distinct`

When no `period` param is provided (default view), the function is called 3× in parallel = **9 unindexed queries per request**. All computation happens in-memory in JS.

### Fix

Replace with a single `$queryRaw` using PostgreSQL `LATERAL` joins. Each LATERAL does a fast index seek using the `(characterId, createdAt)` composite index.

```sql
SELECT
  c.id            AS "characterId",
  c.name          AS "characterName",
  c.vocation,
  c.world,
  start_exp.value AS "startValue",
  end_exp.value   AS "endValue",
  end_exp.level
FROM "Character" c
INNER JOIN LATERAL (
  SELECT value, level FROM "DailyExperience"
  WHERE "characterId" = c.id AND "createdAt" >= $1
  ORDER BY "createdAt" ASC LIMIT 1
) start_exp ON true
INNER JOIN LATERAL (
  SELECT value, level FROM "DailyExperience"
  WHERE "characterId" = c.id AND "createdAt" <= $2
  ORDER BY "createdAt" DESC LIMIT 1
) end_exp ON true
WHERE c.world ILIKE $3
  AND end_exp.value > start_exp.value
ORDER BY (end_exp.value - start_exp.value) DESC
LIMIT $4
```

Gain computation and sorting move to the DB. No in-memory sort over thousands of JS objects.

The function signature and return type (`ExperienceGain[]`) stay identical so callers need no changes.

---

## Section 3 — Caching Layer

### 3a. World leaderboard — `unstable_cache`

Wrap `calculateExperienceGains` results in Next.js `unstable_cache` keyed by `['leaderboard', world, period]` (string array — `unstable_cache` keys must be serializable). TTL: 10 minutes. Data comes from a daily cron — recomputing on every HTTP request is wasteful.

**File:** `apps/web/src/app/api/experience-by-world/[...params]/route.ts`

### 3b. `/api/worlds` — fetch revalidation

Add `next: { revalidate: 3600 }` to the `fetch()` call. World list rarely changes. Currently hits TibiaData API on every world selector interaction.

**File:** `apps/web/src/app/api/worlds/route.ts`

### 3c. `/api/character/[name]` — fetch revalidation

Add `next: { revalidate: 300 }` (5 min) to the TibiaData `fetch()` call. Character data from external API doesn't change within seconds. Our DB lookup is already fast post-indexes; the external fetch is the remaining bottleneck.

**File:** `apps/web/src/app/api/character/[name]/route.ts`

---

## Section 4 — Middleware Conditional Auth

**File:** `apps/web/src/middleware.ts`

### Current problem

`await auth()` is called on every request matching `/`, `/(pt|en)/:path*`, `/dashboard/:path*` — including all public pages. This hits the session store on every navigation regardless of whether auth is needed.

### Fix

Check route against `PROTECTED_ROUTES` before calling `auth()`. Public routes skip session lookup entirely.

```ts
const isProtected = PROTECTED_ROUTES.some(r => request.nextUrl.pathname.includes(r));
if (isProtected) {
  const session = await auth();
  if (!session) return NextResponse.redirect(new URL("/", request.url));
}
```

---

## Files Changed

| File | Change |
|---|---|
| `packages/database/prisma/schema.prisma` | Add 7 indexes |
| `apps/web/src/app/api/experience-by-world/[...params]/route.ts` | Replace `calculateExperienceGains` + add `unstable_cache` |
| `apps/web/src/app/api/worlds/route.ts` | Add fetch revalidation |
| `apps/web/src/app/api/character/[name]/route.ts` | Add fetch revalidation |
| `apps/web/src/middleware.ts` | Conditional auth check |
| Migration file (auto-generated) | DB indexes |

---

## Success Criteria

- World leaderboard endpoint responds in < 500ms (currently timing out)
- Home page loads without DB timeout
- `/api/worlds` stops hammering TibiaData API on every request
- Public pages skip session store lookup
