# Design Spec: Chart Date Offset (D-1 adjustment)

This document specifies the design for aligning the dates displayed in XP history charts with the corresponding dates shown in experience tables.

## Problem Description

The XP history graphs and tables show mismatched dates for the same XP entries. For example:
- In the table, XP gained on May 31st (31/05/2026) is shown correctly as "31/05/2026" because the rendering code subtracts 1 day from the database entry date (`moment(day.date).subtract(1, "day")`).
- In the bar chart, this same XP entry is shown on June 1st ("01") because the date has not been adjusted.

To ensure consistency across the application, all charts displaying experience history from the database should apply a D-1 adjustment.

## Scope

The changes will apply to:
1. **Individual Character progress timeline**: [progress-timeline.tsx](file:///home/guih/www/tibiarise/apps/web/src/components/characters/progress-timeline.tsx)
2. **Character comparison timeline**: [compare-characters.tsx](file:///home/guih/www/tibiarise/apps/web/src/views/compare-characters.tsx)

## Proposed Changes

### 1. Progress Timeline Component

We will modify [progress-timeline.tsx](file:///home/guih/www/tibiarise/apps/web/src/components/characters/progress-timeline.tsx) to perform the D-1 adjustment when constructing `chartData`:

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

By adjusting the date inside the data payload directly:
- The `XAxis` formatter (`moment(d).format("DD")`) will automatically show the D-1 day.
- The `CustomTooltip` component (`moment(item.payload.date).format("DD MMM")`) will also display the correct date.

### 2. Compare Characters View

We will modify the `buildChartData` helper function in [compare-characters.tsx](file:///home/guih/www/tibiarise/apps/web/src/views/compare-characters.tsx) to perform D-1 adjustment on the dates before they are formatted as localized strings:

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

## Verification Plan

We will verify this manually by running the application dev server or by building the code to ensure there are no build, TypeScript, or rendering issues:
- `npm run lint` or `turbo run lint`
- Inspecting chart date alignment against the table representation.
