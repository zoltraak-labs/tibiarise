# Performance Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate production slowness on world leaderboards and across the app by adding missing DB indexes, rewriting an N+1 query pattern, adding caching, and removing unnecessary session lookups on public pages.

**Architecture:** Add PostgreSQL indexes via Prisma migration (immediate full-table-scan fix), replace a 3-query JS-computed leaderboard with a single LATERAL-join SQL query, wrap hot API endpoints with Next.js fetch/unstable_cache, and guard middleware auth behind a route check.

**Tech Stack:** Next.js 15 App Router, Prisma 7 with pg adapter, PostgreSQL, `next/cache` `unstable_cache`, `next-intl` middleware

---

## File Map

| File | Change |
|---|---|
| `packages/database/prisma/schema.prisma` | Add 7 `@@index` directives |
| `apps/web/src/app/api/experience-by-world/[...params]/route.ts` | Full rewrite of `calculateExperienceGains` + add `unstable_cache` |
| `apps/web/src/app/api/worlds/route.ts` | Add `next: { revalidate: 3600 }` to fetch |
| `apps/web/src/app/api/character/[name]/route.ts` | Add `next: { revalidate: 300 }` to fetch |
| `apps/web/src/middleware.ts` | Guard `auth()` behind protected-route check |

---

## Task 1: Add DB Indexes to Prisma Schema

**Files:**
- Modify: `packages/database/prisma/schema.prisma`

The schema has no explicit indexes. Every query does a full sequential scan. With thousands of rows in `DailyExperience` growing to millions, this causes timeouts on virtually every endpoint.

- [ ] **Step 1: Open the schema and add indexes to three models**

Open `packages/database/prisma/schema.prisma`. Add the `@@index` directives shown below. Do not change any field definitions — only append the index lines at the end of each model block.

```prisma
model Character {
    id              String            @id @default(uuid())
    name            String            @unique
    world           String
    level           Int
    experience      BigInt
    streak          Int               @default(1)
    createdAt       DateTime          @default(now())
    updatedAt       DateTime          @updatedAt
    userId          String?
    verified        Boolean?          @default(false)
    verifiedAt      DateTime?
    vocation        String?
    user            User?             @relation(fields: [userId], references: [id])
    dailyExperience DailyExperience[]
    PartyMember     PartyMember[]
    profitHistory   ProfitEntry[]
    formerNames     String[]          @default([])
    formerWorlds    String[]          @default([])

    @@index([world])
    @@index([userId])
}

model ProfitEntry {
    id             String    @id @default(uuid())
    characterId    String
    huntName       String    @default("")
    huntDate       DateTime  @default(now())
    profit         BigInt
    preyCardsUsed  Int
    boostsValue    Int
    tibiaCoinValue BigInt
    netProfit      BigInt    @default(0)
    createdAt      DateTime  @default(now())
    updatedAt      DateTime  @updatedAt
    huntDuration   Int?
    character      Character @relation(fields: [characterId], references: [id])

    @@index([characterId])
    @@index([createdAt])
}

model DailyExperience {
    id          String    @id @default(uuid())
    value       BigInt
    level       Int
    date        String
    characterId String
    createdAt   DateTime  @default(now())
    updatedAt   DateTime  @updatedAt
    character   Character @relation(fields: [characterId], references: [id])

    @@index([characterId])
    @@index([characterId, createdAt])
    @@index([date])
}
```

- [ ] **Step 2: Run the migration**

```bash
cd packages/database && npx prisma migrate dev --name add_performance_indexes
```

Expected output:
```
Applying migration `20260525000000_add_performance_indexes`
Your database is now in sync with your schema.
✔ Generated Prisma Client
```

Prisma automatically regenerates the client after `migrate dev`. PostgreSQL builds the indexes in the background — no table locks, no downtime.

- [ ] **Step 3: Verify migration file was created**

```bash
ls packages/database/prisma/migrations/ | grep performance
```

Expected: a folder named `<timestamp>_add_performance_indexes`.

- [ ] **Step 4: Commit**

```bash
git add packages/database/prisma/schema.prisma packages/database/prisma/migrations/
git commit -m "perf: add db indexes for character, daily experience, profit entry"
```

---

## Task 2: Rewrite `calculateExperienceGains` with Single SQL Query

**Files:**
- Modify: `apps/web/src/app/api/experience-by-world/[...params]/route.ts`

**Current problem:** `calculateExperienceGains` runs 3 separate queries (fetch all chars for world → start DailyExperience IN clause → end DailyExperience IN clause), then sorts thousands of objects in JavaScript. When the "all periods" view calls it 3× in parallel, that's 9 unindexed queries per request.

**Fix:** Replace with a single `$queryRaw` using PostgreSQL `LATERAL` joins. Each LATERAL is an index seek on the `(characterId, createdAt)` composite index. Computation and sorting move to the DB.

- [ ] **Step 1: Replace the entire file content**

Replace `apps/web/src/app/api/experience-by-world/[...params]/route.ts` with:

```typescript
import { prisma } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

export interface ExperienceGain {
  characterId: string;
  characterName: string;
  level: number;
  world: string;
  vocation: string | null;
  experienceGained: number;
  experiencePerHour: number;
  percentageGain: number;
}

interface TimePeriod {
  startDate: Date;
  endDate: Date;
  label: string;
}

function getTimePeriods(): {
  yesterday: TimePeriod;
  lastWeek: TimePeriod;
  lastMonth: TimePeriod;
} {
  const today = new Date();
  today.setHours(23, 59, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  weekAgo.setHours(0, 0, 0, 0);

  const monthAgo = new Date(today);
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  monthAgo.setHours(0, 0, 0, 0);

  return {
    yesterday: { startDate: yesterday, endDate: today, label: "daily" },
    lastWeek: { startDate: weekAgo, endDate: today, label: "weekly" },
    lastMonth: { startDate: monthAgo, endDate: today, label: "monthly" },
  };
}

type RawExperienceGainRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  startValue: bigint;
  endValue: bigint;
  level: number;
  startCreatedAt: Date;
  endCreatedAt: Date;
};

async function calculateExperienceGains(
  world: string,
  startDate: Date,
  endDate: Date,
): Promise<ExperienceGain[]> {
  const rows = await prisma.$queryRaw<RawExperienceGainRow[]>`
    SELECT
      c.id                  AS "characterId",
      c.name                AS "characterName",
      c.vocation,
      c.world,
      start_exp.value       AS "startValue",
      end_exp.value         AS "endValue",
      end_exp.level,
      start_exp."createdAt" AS "startCreatedAt",
      end_exp."createdAt"   AS "endCreatedAt"
    FROM "Character" c
    INNER JOIN LATERAL (
      SELECT value, level, "createdAt" FROM "DailyExperience"
      WHERE "characterId" = c.id AND "createdAt" >= ${startDate}
      ORDER BY "createdAt" ASC LIMIT 1
    ) start_exp ON true
    INNER JOIN LATERAL (
      SELECT value, level, "createdAt" FROM "DailyExperience"
      WHERE "characterId" = c.id AND "createdAt" <= ${endDate}
      ORDER BY "createdAt" DESC LIMIT 1
    ) end_exp ON true
    WHERE c.world ILIKE ${world}
      AND end_exp.value > start_exp.value
    ORDER BY (end_exp.value - start_exp.value) DESC
    LIMIT 100
  `;

  return rows.map((row) => {
    const expGained = Number(row.endValue) - Number(row.startValue);
    const hoursDiff =
      (row.endCreatedAt.getTime() - row.startCreatedAt.getTime()) /
      (1000 * 60 * 60);
    const expPerHour =
      hoursDiff > 0 ? Math.round(expGained / hoursDiff) : expGained;
    const percentageGain = (expGained / Number(row.startValue)) * 100;

    return {
      characterId: row.characterId,
      characterName: row.characterName,
      level: row.level,
      vocation: row.vocation,
      world: row.world,
      experienceGained: expGained,
      experiencePerHour: expPerHour,
      percentageGain: parseFloat(percentageGain.toFixed(2)),
    };
  });
}

const getCachedExperienceGains = unstable_cache(
  async (world: string, startDateISO: string, endDateISO: string) =>
    calculateExperienceGains(world, new Date(startDateISO), new Date(endDateISO)),
  ["leaderboard"],
  { revalidate: 600 },
);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ params: string[] }> },
) {
  const { params: routeParams } = await params;

  if (!routeParams || routeParams.length === 0) {
    return NextResponse.json(
      { error: "World parameter is required" },
      { status: 400 },
    );
  }

  const world = routeParams[0];
  const period = routeParams[1] as "daily" | "weekly" | "monthly" | undefined;

  try {
    const periods = getTimePeriods();

    if (period) {
      let timePeriod: TimePeriod;
      switch (period) {
        case "daily":
          timePeriod = periods.yesterday;
          break;
        case "weekly":
          timePeriod = periods.lastWeek;
          break;
        case "monthly":
          timePeriod = periods.lastMonth;
          break;
        default:
          return NextResponse.json(
            { error: `Invalid period: ${period}` },
            { status: 400 },
          );
      }

      const gains = await getCachedExperienceGains(
        world,
        timePeriod.startDate.toISOString(),
        timePeriod.endDate.toISOString(),
      );

      return NextResponse.json({
        world,
        period: {
          type: period,
          startDate: timePeriod.startDate,
          endDate: timePeriod.endDate,
        },
        topGainers: gains,
      });
    }

    const [yesterdayGains, weeklyGains, monthlyGains] = await Promise.all([
      getCachedExperienceGains(
        world,
        periods.yesterday.startDate.toISOString(),
        periods.yesterday.endDate.toISOString(),
      ),
      getCachedExperienceGains(
        world,
        periods.lastWeek.startDate.toISOString(),
        periods.lastWeek.endDate.toISOString(),
      ),
      getCachedExperienceGains(
        world,
        periods.lastMonth.startDate.toISOString(),
        periods.lastMonth.endDate.toISOString(),
      ),
    ]);

    return NextResponse.json({
      world,
      periods: {
        yesterday: {
          startDate: periods.yesterday.startDate,
          endDate: periods.yesterday.endDate,
          topGainers: yesterdayGains,
        },
        lastWeek: {
          startDate: periods.lastWeek.startDate,
          endDate: periods.lastWeek.endDate,
          topGainers: weeklyGains,
        },
        lastMonth: {
          startDate: periods.lastMonth.startDate,
          endDate: periods.lastMonth.endDate,
          topGainers: monthlyGains,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching experience by world:", error);
    return NextResponse.json(
      { error: "Failed to fetch experience data" },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd apps/web && npx tsc --noEmit
```

Expected: no errors. If you see `Property 'X' does not exist on type 'RawExperienceGainRow'`, check that the SQL column aliases in the query exactly match the property names in the type (case-sensitive).

- [ ] **Step 3: Smoke test the endpoint**

Start the dev server:
```bash
npm run dev:web
```

Then in a second terminal, pick any world name from the DB and call:
```bash
curl "http://localhost:3000/api/experience-by-world/Antica/daily"
```

Expected: JSON with `world`, `period`, `topGainers` array. If `topGainers` is empty but the world has characters with daily experience data, check that the `createdAt` date range covers the actual data.

- [ ] **Step 4: Commit**

```bash
git add "apps/web/src/app/api/experience-by-world/[...params]/route.ts"
git commit -m "perf: replace calculateExperienceGains N+1 queries with single LATERAL join + add unstable_cache"
```

---

## Task 3: Add Fetch Cache to `/api/worlds`

**Files:**
- Modify: `apps/web/src/app/api/worlds/route.ts`

Currently this route calls TibiaData API on every request with no caching. World list changes rarely (new worlds are announced weeks in advance). This pattern is already used in `/api/hunting-places` and `/api/items`.

- [ ] **Step 1: Add `next: { revalidate: 3600 }` to the fetch call**

In `apps/web/src/app/api/worlds/route.ts`, change:

```typescript
const response = await fetch(`${TIBIA_DATA_API_URL}/worlds`);
```

to:

```typescript
const response = await fetch(`${TIBIA_DATA_API_URL}/worlds`, {
  next: { revalidate: 3600 },
});
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/app/api/worlds/route.ts
git commit -m "perf: cache /api/worlds response for 1 hour"
```

---

## Task 4: Add Fetch Cache to `/api/character/[name]`

**Files:**
- Modify: `apps/web/src/app/api/character/[name]/route.ts`

The TibiaData fetch inside the character endpoint has no caching. Every character profile page load hits the external API. Character data doesn't change within seconds.

- [ ] **Step 1: Add `next: { revalidate: 300 }` to the TibiaData fetch**

In `apps/web/src/app/api/character/[name]/route.ts`, change:

```typescript
const response = await fetch(`${TIBIA_DATA_API_URL}/character/${encodeURIComponent(name)}`);
```

to:

```typescript
const response = await fetch(
  `${TIBIA_DATA_API_URL}/character/${encodeURIComponent(name)}`,
  { next: { revalidate: 300 } },
);
```

- [ ] **Step 2: Commit**

```bash
git add "apps/web/src/app/api/character/[name]/route.ts"
git commit -m "perf: cache TibiaData character fetch for 5 minutes"
```

---

## Task 5: Fix Middleware — Conditional Auth

**Files:**
- Modify: `apps/web/src/middleware.ts`

`await auth()` is called unconditionally on every request matching `/`, `/(pt|en)/:path*`, and `/dashboard/:path*`. This hits the session store on every public page navigation — home, character profiles, world leaderboard, tools.

- [ ] **Step 1: Replace the middleware function body**

In `apps/web/src/middleware.ts`, replace the entire `middleware` function (keep imports, `PROTECTED_ROUTES`, and `config` unchanged):

```typescript
export default async function middleware(request: NextRequest) {
  const isProtected = PROTECTED_ROUTES.some((route) =>
    request.nextUrl.pathname.includes(route),
  );

  if (isProtected) {
    const session = await auth();
    if (!session) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const defaultLocale = request.headers.get("x-your-custom-locale") || "en";
  const handleI18nRouting = createMiddleware(routing);
  const response = handleI18nRouting(request);
  response.headers.set("x-your-custom-locale", defaultLocale);

  return response;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd apps/web && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Test protected route still redirects unauthenticated users**

Start the dev server (`npm run dev:web`) and open an incognito browser window. Navigate to `http://localhost:3000/dashboard`. Expected: redirect to `/` (home page). Navigate to `http://localhost:3000` and a character profile. Expected: pages load without any auth errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/middleware.ts
git commit -m "perf: skip auth() on public routes in middleware"
```

---

## Task 6: Verify Build and Deploy

- [ ] **Step 1: Run full build to confirm no regressions**

```bash
npm run build --filter=@tibiarise/web
```

Expected: `✓ Compiled successfully`. No TypeScript errors, no missing module errors.

- [ ] **Step 2: Verify migration runs cleanly in production**

When deploying, the `deploy:web` script runs `npm run db:migrate` which calls `prisma migrate deploy`. This applies the new migration. Confirm the migration file exists:

```bash
ls packages/database/prisma/migrations/ | grep performance
```

Expected: `<timestamp>_add_performance_indexes`

- [ ] **Step 3: Post-deploy smoke test**

After deploying, hit the world leaderboard with a world that has data:

```bash
curl "https://<your-domain>/api/experience-by-world/Antica/daily"
```

Expected: response under 500ms, `topGainers` array populated. First request computes and caches; subsequent requests within 10 minutes return from cache instantly.
