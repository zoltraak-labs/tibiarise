# Chart Date Offset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the date displays in the XP history charts with the D-1 dates in the experience tables.

**Architecture:** We will adjust the date values during chart data mapping:
1. In `ProgressTimeline`, subtract 1 day from each entry's date before generating `chartData`.
2. In `CompareCharactersView`, subtract 1 day from each date inside `buildChartData` before generating `dateLabel`.

**Tech Stack:** React, Next.js, Recharts, Moment.js, TypeScript

---

### Task 1: Update Progress Timeline Component

**Files:**
- Modify: `apps/web/src/components/characters/progress-timeline.tsx:49-56`

- [ ] **Step 1: Apply D-1 offset in chartData mapping**

Update `chartData` generation to subtract 1 day using `moment`:
```typescript
  const chartData = last30.map((entry: { date: string; experience: number; level: number }) => ({
    date: moment(entry.date).subtract(1, "day").toISOString(),
    xp: entry.experience,
    level: entry.level,
    isZero: entry.experience === 0,
    isNegative: entry.experience < 0,
    isBest: entry.experience === maxXP && maxXP > 0,
  }));
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/characters/progress-timeline.tsx
git commit -m "fix(web): apply D-1 date offset to individual progress timeline chart"
```

### Task 2: Update Character Comparison View

**Files:**
- Modify: `apps/web/src/views/compare-characters.tsx:171-182`

- [ ] **Step 1: Apply D-1 offset in buildChartData**

Modify the date label generation inside `buildChartData` to subtract 1 day:
```typescript
      let dateLabel = `Day ${i + 1}`;
      if (fItem && fItem.date) {
        const d = new Date(fItem.date);
        d.setDate(d.getDate() - 1);
        dateLabel = d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        });
      } else if (sItem && sItem.date) {
        const d = new Date(sItem.date);
        d.setDate(d.getDate() - 1);
        dateLabel = d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        });
      }
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/views/compare-characters.tsx
git commit -m "fix(web): apply D-1 date offset to comparison timeline chart"
```

### Task 3: Verify the Changes

**Files:**
- Verify: No files modified, only run commands.

- [ ] **Step 1: Run linter**

Run command:
```bash
npm run lint
```
Verify there are no lint/TypeScript errors.

- [ ] **Step 2: Build the project**

Run command:
```bash
npm run build
```
Verify the build succeeds without error.
