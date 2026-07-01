# Experience Simulator Input Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace slider+input pairs with inputs-only using blur-commit pattern, fixing the mid-typing reset bug.

**Architecture:** Single file change. Add string display states per input; `onChange` updates string only; `onBlur`/Enter parses, clamps, commits to numeric state, syncs string back. Remove sliders, range labels, and goalLevel sync `useEffect`.

**Tech Stack:** React, TypeScript, Next.js, Tailwind CSS

---

## File Map

- Modify: `apps/web/src/views/experience-simulator.tsx`

---

### Task 1: Add string display states and remove goalLevel sync useEffect

**Files:**

- Modify: `apps/web/src/views/experience-simulator.tsx:15-30`

- [ ] **Step 1: Replace state declarations and remove useEffect**

Find the current state block (lines 15–30) and replace with:

```tsx
const [currentLevel, setCurrentLevel] = useState<number>(300);
const [goalLevel, setGoalLevel] = useState<number>(400);
const [dailyExperience, setDailyExperience] = useState<number>(5000000);

const [currentLevelInput, setCurrentLevelInput] = useState<string>("300");
const [goalLevelInput, setGoalLevelInput] = useState<string>("400");
const [dailyXpInput, setDailyXpInput] = useState<string>("5000000");
```

Delete the entire `useEffect` block below (the one that reads `if (goalLevel <= currentLevel) { setGoalLevel(currentLevel + 1); }`). The second `useEffect` for calculations stays.

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /Users/guilhermelv/www/tibiarise
npx tsc --noEmit -p apps/web/tsconfig.json 2>&1 | head -30
```

Expected: no errors (or same errors as before this change — don't introduce new ones).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "refactor: add blur-commit string states, remove goalLevel sync effect"
```

---

### Task 2: Add blur-commit handler functions

**Files:**

- Modify: `apps/web/src/views/experience-simulator.tsx` — add handlers after the existing `useEffect` blocks, before `getMilestones`

- [ ] **Step 1: Add the three commit handlers**

Insert this block after the calculations `useEffect` (after line 43) and before `const getMilestones`:

```tsx
const commitCurrentLevel = () => {
  const parsed = parseInt(currentLevelInput, 10);
  const val = isNaN(parsed)
    ? currentLevel
    : Math.max(1, Math.min(2000, parsed));
  setCurrentLevel(val);
  setCurrentLevelInput(String(val));
  if (goalLevel <= val) {
    const newGoal = val + 1;
    setGoalLevel(newGoal);
    setGoalLevelInput(String(newGoal));
  }
};

const commitGoalLevel = () => {
  const parsed = parseInt(goalLevelInput, 10);
  const val = isNaN(parsed)
    ? goalLevel
    : Math.max(currentLevel + 1, Math.min(2000, parsed));
  setGoalLevel(val);
  setGoalLevelInput(String(val));
};

const commitDailyXp = () => {
  const raw = dailyXpInput.replace(/[^0-9]/g, "");
  const parsed = parseInt(raw, 10);
  const val = isNaN(parsed) ? dailyExperience : Math.max(0, parsed);
  setDailyExperience(val);
  setDailyXpInput(String(val));
};
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit -p apps/web/tsconfig.json 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "refactor: add blur-commit handlers for level and xp inputs"
```

---

### Task 3: Replace Current Level slider section with input-only

**Files:**

- Modify: `apps/web/src/views/experience-simulator.tsx:116-147`

- [ ] **Step 1: Replace the Current Level slider block**

Find the `{/* Slider 1: Current Level */}` section (lines 116–147) and replace entirely with:

```tsx
{
  /* Current Level */
}
<div className="space-y-2">
  <div className="flex justify-between items-center">
    <label className="text-xs font-bold uppercase tracking-wider text-ink">
      {t("form.currentLevel.label")}
    </label>
    <div className="flex items-center gap-2">
      <input
        type="number"
        value={currentLevelInput}
        onChange={(e) => setCurrentLevelInput(e.target.value)}
        onBlur={commitCurrentLevel}
        onKeyDown={(e) => e.key === "Enter" && commitCurrentLevel()}
        className="w-20 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-primary focus:ring-1 focus:ring-primary focus:outline-none"
      />
      <span className="text-xs font-bold text-ink">LVL</span>
    </div>
  </div>
  <p className="text-[10px] text-ink font-mono text-right">1 – 2,000</p>
</div>;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit -p apps/web/tsconfig.json 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "feat: replace current level slider with input-only"
```

---

### Task 4: Replace Goal Level slider section with input-only

**Files:**

- Modify: `apps/web/src/views/experience-simulator.tsx` — Goal Level section

- [ ] **Step 1: Replace the Goal Level slider block**

Find the `{/* Slider 2: Goal Level */}` section and replace entirely with:

```tsx
{
  /* Goal Level */
}
<div className="space-y-2">
  <div className="flex justify-between items-center">
    <label className="text-xs font-bold uppercase tracking-wider text-ink">
      {t("form.goalLevel.label")}
    </label>
    <div className="flex items-center gap-2">
      <input
        type="number"
        value={goalLevelInput}
        onChange={(e) => setGoalLevelInput(e.target.value)}
        onBlur={commitGoalLevel}
        onKeyDown={(e) => e.key === "Enter" && commitGoalLevel()}
        className="w-20 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
      />
      <span className="text-xs font-bold text-ink">LVL</span>
    </div>
  </div>
  <p className="text-[10px] text-ink font-mono text-right">
    &gt; current level
  </p>
</div>;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit -p apps/web/tsconfig.json 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "feat: replace goal level slider with input-only, fix mid-typing reset bug"
```

---

### Task 5: Replace Daily XP slider section with input-only

**Files:**

- Modify: `apps/web/src/views/experience-simulator.tsx` — Daily XP section

- [ ] **Step 1: Replace the Daily XP slider block**

Find the `{/* Slider 3: Daily XP */}` section and replace entirely with:

```tsx
{
  /* Daily XP */
}
<div className="space-y-2">
  <div className="flex justify-between items-center">
    <label className="text-xs font-bold uppercase tracking-wider text-ink">
      {t("form.dailyExperience.label")}
    </label>
    <div className="flex items-center gap-2">
      <input
        type="text"
        inputMode="numeric"
        value={dailyXpInput}
        onChange={(e) => setDailyXpInput(e.target.value)}
        onBlur={commitDailyXp}
        onKeyDown={(e) => e.key === "Enter" && commitDailyXp()}
        className="w-32 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-[#34D399] focus:ring-1 focus:ring-[#34D399] focus:outline-none"
      />
      <span className="text-xs font-bold text-ink">XP</span>
    </div>
  </div>
  <p className="text-[10px] text-ink font-mono text-right">XP per day</p>
</div>;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit -p apps/web/tsconfig.json 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "feat: replace daily xp slider with input-only"
```

---

### Task 6: Manual verification

- [ ] **Step 1: Start dev server**

```bash
cd /Users/guilhermelv/www/tibiarise
pnpm dev
```

- [ ] **Step 2: Open simulator page**

Navigate to `http://localhost:3000/tools/experience-simulator` (or locale equivalent).

- [ ] **Step 3: Test mid-typing fix (the original bug)**

1. Click the Goal Level input
2. Select all, type `5` — should show `5`, NOT reset to `401`
3. Continue typing `00` to make `500` — should remain `500` in input
4. Press Tab or click away — should commit to `500` and results should update

- [ ] **Step 4: Test edge cases**

| Action                                                       | Expected result                 |
| ------------------------------------------------------------ | ------------------------------- |
| Clear goalLevel input, blur                                  | Reverts to previous valid value |
| Type `abc` in goalLevel, blur                                | Reverts to previous valid value |
| Set currentLevel to 500, goalLevel to 300, blur currentLevel | goalLevel auto-bumps to 501     |
| Type `0` in dailyXP, blur                                    | Commits 0, days show 0          |
| Press Enter in any input                                     | Same as blur — commits value    |
| No sliders visible                                           | Confirmed — only inputs remain  |

- [ ] **Step 5: Commit if any fixes needed, else done**

```bash
git add apps/web/src/views/experience-simulator.tsx
git commit -m "fix: polish experience simulator input behavior"
```
