# Char Tracking Hero Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the character page into a memorable hero feature: XP as protagonist stat with animated bar, visual progress timeline replacing the flat table, stats cards, and phase-1 visual-only badges calculated from existing data.

**Architecture:** New components added to `src/components/characters/`. Badge logic lives in a pure utility function `src/utils/calculate-badges.ts`. All calculations use the existing `CharacterData` shape — no model changes or new API endpoints needed. `character-profile.tsx` composes the new components, replacing `ExperienceTable`.

**Tech Stack:** Next.js 14, React, TanStack Query (existing), Recharts (new dependency for bar chart), Tailwind CSS v4, next-intl

**Prerequisites:** Visual identity plan should be completed first (color tokens like `--color-gold` must exist in globals.css).

---

## Data Shape Reference

The existing `CharacterData` type (from `src/models/character-data.model.ts`):

```ts
export type ExperienceTableValue = {
  date: string;
  experience: number;
  totalExperience: number;
  level: number;
};

export type CharacterData = {
  character: CharacterInfo;
  experienceTable: ExperienceTableValue[];
};

type CharacterInfo = {
  name: string;
  level: string;
  world: string;
  vocation: string;
  sex: string;
  isVerified: boolean;
  verifiedAt: string | null;
  guild: { name: string; rank: string };
};
```

`experienceTable[0]` = most recent entry. `experienceTable` is ordered most-recent-first (confirmed by existing usage in `progress-log.tsx` and `character-table-experience.tsx`).

---

## File Map

| File                                              | Action | Responsibility                               |
| ------------------------------------------------- | ------ | -------------------------------------------- |
| `src/utils/calculate-badges.ts`                   | Create | Pure badge calculation, no side effects      |
| `src/components/characters/xp-hero-stat.tsx`      | Create | XP hero number + animated bar + context line |
| `src/components/characters/stats-cards.tsx`       | Create | 4 stat cards grid                            |
| `src/components/characters/progress-timeline.tsx` | Create | Bar chart replacing flat table               |
| `src/components/characters/badges.tsx`            | Create | Badge grid with locked/unlocked states       |
| `src/views/character-profile.tsx`                 | Modify | Compose new components, remove old layout    |
| `dictionaries/en.json`                            | Modify | Badge names, criteria text, new labels       |
| `dictionaries/pt.json`                            | Modify | Portuguese translations for above            |

---

## Task 1: Install Recharts

**Files:**

- Modify: `package.json` (via npm)

- [ ] **Step 1: Install**

```bash
npm install recharts
```

Expected: `added N packages`, no peer dependency errors.

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: install recharts for progress timeline"
```

---

## Task 2: Create badge calculation utility

**Files:**

- Create: `src/utils/calculate-badges.ts`

- [ ] **Step 1: Write the utility**

Create `src/utils/calculate-badges.ts`:

```ts
import { CharacterData } from "@/models/character-data.model";

export type BadgeId =
  | "unstoppable"
  | "consistent"
  | "speed_leveler"
  | "grinder"
  | "dedicated"
  | "top_hunter";

export type Badge = {
  id: BadgeId;
  unlocked: boolean;
  progress: number; // 0–1 float, for progress display on locked badges
  threshold: number; // numeric value required to unlock
  current: number; // current numeric value
};

export function calculateBadges(data: CharacterData): Badge[] {
  const table = data.experienceTable;

  // Streak: consecutive days with experience > 0 from most recent
  const streakCount = table.findIndex((entry) => entry.experience === 0);
  const streak = streakCount === -1 ? table.length : streakCount;

  // Levels gained in last 7 days
  const last7 = table.slice(0, 7);
  const levelsIn7Days =
    last7.length > 1
      ? (last7[0].level ?? 0) - (last7[last7.length - 1].level ?? 0)
      : 0;

  // Total days tracked
  const daysTracked = table.length;

  // Best day XP this month (last 30 entries)
  const last30 = table.slice(0, 30);
  const maxXPDay = Math.max(...last30.map((e) => e.experience));
  const totalMonthXP = last30.reduce((sum, e) => sum + e.experience, 0);
  const avgDailyXP = totalMonthXP / (last30.length || 1);

  return [
    {
      id: "unstoppable",
      unlocked: streak >= 30,
      threshold: 30,
      current: streak,
      progress: Math.min(streak / 30, 1),
    },
    {
      id: "consistent",
      unlocked: streak >= 7,
      threshold: 7,
      current: streak,
      progress: Math.min(streak / 7, 1),
    },
    {
      id: "speed_leveler",
      unlocked: levelsIn7Days >= 3,
      threshold: 3,
      current: levelsIn7Days,
      progress: Math.min(levelsIn7Days / 3, 1),
    },
    {
      id: "grinder",
      unlocked: daysTracked >= 100,
      threshold: 100,
      current: daysTracked,
      progress: Math.min(daysTracked / 100, 1),
    },
    {
      id: "dedicated",
      unlocked: daysTracked >= 30,
      threshold: 30,
      current: daysTracked,
      progress: Math.min(daysTracked / 30, 1),
    },
    {
      id: "top_hunter",
      unlocked: maxXPDay > 0 && maxXPDay >= avgDailyXP * 3,
      threshold: Math.round(avgDailyXP * 3),
      current: maxXPDay,
      progress: avgDailyXP > 0 ? Math.min(maxXPDay / (avgDailyXP * 3), 1) : 0,
    },
  ];
}
```

- [ ] **Step 2: Manually verify logic with a quick console test**

You can verify the logic is correct by tracing through an example manually:

- `table` with 35 entries all having `experience > 0` → `streak = 35`, `unstoppable.unlocked = true`, `consistent.unlocked = true`
- `table` with 5 entries → `streak = 5`, both false
- `last7[0].level = 105`, `last7[6].level = 101` → `levelsIn7Days = 4`, `speed_leveler.unlocked = true`

- [ ] **Step 3: Commit**

```bash
git add src/utils/calculate-badges.ts
git commit -m "feat: add badge calculation utility"
```

---

## Task 3: Add badge i18n keys

**Files:**

- Modify: `dictionaries/en.json`
- Modify: `dictionaries/pt.json`

- [ ] **Step 1: Add badge keys to en.json**

In `dictionaries/en.json`, add a new top-level key after `"Footer"`:

```json
"Badges": {
  "unstoppable": {
    "name": "Unstoppable",
    "description": "30+ day XP streak",
    "locked": "Reach a 30-day streak to unlock"
  },
  "consistent": {
    "name": "Consistent",
    "description": "7+ day XP streak",
    "locked": "Reach a 7-day streak to unlock"
  },
  "speed_leveler": {
    "name": "Speed Leveler",
    "description": "3+ levels in one week",
    "locked": "Gain 3 levels in 7 days to unlock"
  },
  "grinder": {
    "name": "Grinder",
    "description": "100+ days tracked",
    "locked": "Track 100 days to unlock ({current}/{threshold})"
  },
  "dedicated": {
    "name": "Dedicated",
    "description": "30+ days tracked",
    "locked": "Track 30 days to unlock ({current}/{threshold})"
  },
  "top_hunter": {
    "name": "Top Hunter",
    "description": "Best XP day 3× your daily average",
    "locked": "Have a standout hunting day to unlock"
  }
}
```

- [ ] **Step 2: Add matching keys to pt.json**

In `dictionaries/pt.json`, add:

```json
"Badges": {
  "unstoppable": {
    "name": "Imparável",
    "description": "Sequência de 30+ dias com XP",
    "locked": "Alcance uma sequência de 30 dias para desbloquear"
  },
  "consistent": {
    "name": "Consistente",
    "description": "Sequência de 7+ dias com XP",
    "locked": "Alcance uma sequência de 7 dias para desbloquear"
  },
  "speed_leveler": {
    "name": "Leveler Veloz",
    "description": "3+ levels em uma semana",
    "locked": "Ganhe 3 levels em 7 dias para desbloquear"
  },
  "grinder": {
    "name": "Grinder",
    "description": "100+ dias registrados",
    "locked": "Registre 100 dias para desbloquear ({current}/{threshold})"
  },
  "dedicated": {
    "name": "Dedicado",
    "description": "30+ dias registrados",
    "locked": "Registre 30 dias para desbloquear ({current}/{threshold})"
  },
  "top_hunter": {
    "name": "Caçador Elite",
    "description": "Melhor dia de XP 3× sua média diária",
    "locked": "Tenha um dia de caçada excepcional para desbloquear"
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add dictionaries/
git commit -m "feat: add badge i18n keys for EN and PT"
```

---

## Task 4: Create Badges component

**Files:**

- Create: `src/components/characters/badges.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/characters/badges.tsx`:

```tsx
"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { calculateBadges, Badge, BadgeId } from "@/utils/calculate-badges";
import { useTranslations } from "next-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const BADGE_ICONS: Record<BadgeId, string> = {
  unstoppable: "🔥",
  consistent: "⚡",
  speed_leveler: "🚀",
  grinder: "💀",
  dedicated: "📅",
  top_hunter: "🏆",
};

function BadgeItem({ badge }: { badge: Badge }) {
  const t = useTranslations("Badges");
  const name = t(`${badge.id}.name`);
  const description = badge.unlocked
    ? t(`${badge.id}.description`)
    : t(`${badge.id}.locked`, {
        current: badge.current,
        threshold: badge.threshold,
      });

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "flex flex-col items-center gap-1 p-3 rounded-lg border cursor-default select-none w-20",
              badge.unlocked
                ? "border-gold/50 bg-gold/10"
                : "border-muted grayscale opacity-40",
            )}
          >
            <span className="text-2xl">{BADGE_ICONS[badge.id]}</span>
            <span className="text-xs font-medium text-center leading-tight">
              {name}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-48 text-sm">{description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function Badges() {
  const { data } = useGetCharacterData();

  if (!data) return null;

  const badges = calculateBadges(data);
  const unlocked = badges.filter((b) => b.unlocked);
  const locked = badges.filter((b) => !b.unlocked);
  const sorted = [...unlocked, ...locked];

  return (
    <div className="mt-8">
      <h3 className="text-lg font-bold mb-4">Achievements</h3>
      <div className="flex flex-wrap gap-3">
        {sorted.map((badge) => (
          <BadgeItem key={badge.id} badge={badge} />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add "Achievements" to i18n**

In `dictionaries/en.json`, inside `"CharacterPage"`, add:

```json
"achievements": "Achievements"
```

In `dictionaries/pt.json`, inside `"CharacterPage"`, add:

```json
"achievements": "Conquistas"
```

Update the hardcoded `"Achievements"` string in `badges.tsx` to use `useTranslations("CharacterPage")` and `t("achievements")`.

- [ ] **Step 3: Commit**

```bash
git add src/components/characters/badges.tsx dictionaries/
git commit -m "feat: add Badges component with locked/unlocked states"
```

---

## Task 5: Create XP Hero Stat component

**Files:**

- Create: `src/components/characters/xp-hero-stat.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/characters/xp-hero-stat.tsx`:

```tsx
"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { useEffect, useRef, useState } from "react";

function AnimatedBar({ value }: { value: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    // Small delay so CSS transition plays on mount
    const timer = setTimeout(() => setWidth(value), 100);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="w-full h-3 rounded-full bg-muted overflow-hidden mt-3">
      <div
        className="h-full rounded-full bg-gold transition-all duration-1000 ease-out"
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function XpHeroStat() {
  const { data, isLoading } = useGetCharacterData();

  if (isLoading || !data) return null;

  const table = data.experienceTable;
  const last30 = table.slice(0, 30);

  const totalMonthXP = last30.reduce((sum, e) => sum + e.experience, 0);

  // Streak
  const streakIndex = table.findIndex((e) => e.experience === 0);
  const streak = streakIndex === -1 ? table.length : streakIndex;

  // Best day XP
  const bestDayXP = Math.max(...last30.map((e) => e.experience));

  // Progress bar: XP this month vs best possible (best day * 30)
  const barPercent =
    bestDayXP > 0 ? Math.min((totalMonthXP / (bestDayXP * 30)) * 100, 100) : 0;

  return (
    <div className="text-center py-8 px-4">
      <p className="text-sm text-ink uppercase tracking-widest mb-2">
        XP This Month
      </p>
      <p className="text-5xl md:text-6xl font-bold text-gold tabular-nums">
        {formatNumberToLocale(totalMonthXP)}
      </p>
      <p className="text-sm text-ink mt-1">
        {data.character.vocation} · {data.character.world}
      </p>
      <AnimatedBar value={barPercent} />
      <div className="flex justify-center gap-8 mt-6 text-sm">
        <div className="text-center">
          <p className="font-bold">{streak}</p>
          <p className="text-ink">day streak 🔥</p>
        </div>
        <div className="text-center">
          <p className="font-bold">
            {formatNumberToLocale(Math.round(totalMonthXP / 30))}
          </p>
          <p className="text-ink">avg / day</p>
        </div>
        <div className="text-center">
          <p className="font-bold">{formatNumberToLocale(bestDayXP)}</p>
          <p className="text-ink">best day</p>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add XpHeroStat i18n strings**

The inline strings ("XP This Month", "day streak 🔥", "avg / day", "best day") should come from i18n. In `dictionaries/en.json` inside `"CharacterPage"`, add:

```json
"hero": {
  "xpThisMonth": "XP This Month",
  "dayStreak": "day streak 🔥",
  "avgDay": "avg / day",
  "bestDay": "best day"
}
```

In `dictionaries/pt.json` inside `"CharacterPage"`, add:

```json
"hero": {
  "xpThisMonth": "XP Este Mês",
  "dayStreak": "dias seguidos 🔥",
  "avgDay": "média / dia",
  "bestDay": "melhor dia"
}
```

Update `xp-hero-stat.tsx` to use `useTranslations("CharacterPage.hero")` and replace each hardcoded string with `t("key")`.

- [ ] **Step 3: Verify `--color-gold` is referenced correctly**

`bg-gold` works only if `--color-gold` is defined in `globals.css` `@theme` block AND Tailwind can see it. Check `globals.css` has `--color-gold: #C9A84C;` inside `@theme`. If visual identity plan is not done yet, add just this one token as a prerequisite.

- [ ] **Step 4: Commit**

```bash
git add src/components/characters/xp-hero-stat.tsx dictionaries/
git commit -m "feat: add XP hero stat component with animated progress bar"
```

---

## Task 6: Create Progress Timeline component

**Files:**

- Create: `src/components/characters/progress-timeline.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/characters/progress-timeline.tsx`:

```tsx
"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import moment from "moment";

type TooltipProps = {
  active?: boolean;
  payload?: Array<{ value: number; payload: { date: string; level: number } }>;
};

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-popover border rounded p-2 text-sm shadow-lg">
      <p className="font-bold">{moment(item.payload.date).format("DD MMM")}</p>
      <p>{formatNumberToLocale(item.value)} XP</p>
      {item.payload.level > 0 && (
        <p className="text-gold">Level {item.payload.level} ⬆</p>
      )}
    </div>
  );
}

export function ProgressTimeline() {
  const { data, isLoading } = useGetCharacterData();

  if (isLoading || !data) return null;

  const last30 = data.experienceTable.slice(0, 30).reverse();
  const maxXP = Math.max(...last30.map((e) => e.experience));

  const chartData = last30.map((entry) => ({
    date: entry.date,
    xp: Math.max(entry.experience, 0), // negative XP shows as 0-height faint bar
    level: entry.level,
    isZero: entry.experience === 0,
    isBest: entry.experience === maxXP && maxXP > 0,
  }));

  return (
    <div className="mt-8">
      <h3 className="text-lg font-bold mb-4">Last 30 Days</h3>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={chartData} barSize={14}>
          <XAxis
            dataKey="date"
            tickFormatter={(d) => moment(d).format("DD")}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="xp" radius={[3, 3, 0, 0]}>
            {chartData.map((entry, index) => (
              <Cell
                key={index}
                fill={
                  entry.isZero
                    ? "hsl(var(--muted))"
                    : entry.isBest
                      ? "#C9A84C"
                      : "hsl(var(--tprimary, 240 5.9% 50%))"
                }
                opacity={entry.isZero ? 0.3 : 1}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
```

- [ ] **Step 2: Add "Last 30 Days" to i18n**

In `dictionaries/en.json` inside `"CharacterPage"`, add:

```json
"last30Days": "Last 30 Days"
```

In `dictionaries/pt.json` inside `"CharacterPage"`, add:

```json
"last30Days": "Últimos 30 Dias"
```

Update the hardcoded `"Last 30 Days"` in `progress-timeline.tsx` to `t("last30Days")` (add `useTranslations("CharacterPage")`).

- [ ] **Step 3: Commit**

```bash
git add src/components/characters/progress-timeline.tsx dictionaries/
git commit -m "feat: add ProgressTimeline component with Recharts bar chart"
```

---

## Task 7: Compose new layout in CharacterProfileView

**Files:**

- Modify: `src/views/character-profile.tsx`

- [ ] **Step 1: Replace the existing layout**

The current `src/views/character-profile.tsx` renders:

```tsx
<div className="grid md:grid-cols-2 gap-4">
  <CharacterInformation />
  <ProgressLog />
</div>
<ExperienceTable />
```

Replace this section with:

```tsx
<XpHeroStat />
<div className="grid md:grid-cols-2 gap-4 mt-8">
  <CharacterInformation />
  <ProgressLog />
</div>
<ProgressTimeline />
<Badges />
```

Add the new imports at the top of the file:

```tsx
import { XpHeroStat } from "@/components/characters/xp-hero-stat";
import { ProgressTimeline } from "@/components/characters/progress-timeline";
import { Badges } from "@/components/characters/badges";
```

Remove the now-unused import:

```tsx
// Remove this line:
import { ExperienceTable } from "@/components/characters/character-table-experience";
```

- [ ] **Step 2: Verify character page in browser**

Navigate to a character page (e.g. `localhost:3000/en/character/Kharsek`). Should show:

- XP hero stat with animated bar at top
- 2-column grid with CharacterInformation and ProgressLog
- Bar chart timeline below
- Badge grid at bottom

- [ ] **Step 3: Commit**

```bash
git add src/views/character-profile.tsx
git commit -m "feat: compose char tracking hero layout in CharacterProfileView"
```

---

## Task 8: Final smoke test

- [ ] **Step 1: Check all success criteria**

| Criterion                              | How to test                                                           |
| -------------------------------------- | --------------------------------------------------------------------- |
| XP bar animates on load                | Load character page — bar fills from left to right over ~1 second     |
| Bar doesn't re-animate on every render | Switch language — bar should not re-animate                           |
| Best day bar is gold                   | Bar chart — tallest bar or best day is `#C9A84C`                      |
| Zero-XP days show faint bar            | If character has zero-XP days, they appear as short faint bars        |
| Badges: unlocked full color            | If streak >= 7, "Consistent" badge appears full color                 |
| Badges: locked greyed                  | Locked badges appear at 40% opacity, greyscale                        |
| Badge tooltip shows locked message     | Hover locked badge — shows criteria text                              |
| Language switch                        | Switch to PT — "XP Este Mês", "Últimos 30 Dias", "Conquistas" visible |

- [ ] **Step 2: Test on mobile viewport**

In browser devtools, set width to 390px. Verify: XP hero stat readable, bar chart scrollable, badge grid wraps cleanly (max 3 rows).

- [ ] **Step 3: Final commit**

```bash
git add -p
git commit -m "feat: char tracking hero feature complete"
```
