# Visual Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give TibiaRise a memorable Tibia-themed visual identity: medieval color palette, Cinzel serif titles, and Tibia fankit assets replacing generic icons.

**Architecture:** Color tokens added to `globals.css` under Tailwind's `@theme`; Cinzel loaded via `next/font/google` in the public layout; fankit sprite assets downloaded to `/public/assets/`; each component updated independently to use the new tokens and sprites.

**Tech Stack:** Next.js 14, Tailwind CSS v4, `next/font/google`, Google Fonts (Cinzel), Tibia Official Fankit assets

**Prerequisites:** Bug fixes plan should be completed first (theme toggle must work for palette to be testable in both modes).

---

## File Map

| File                                      | Action        | Responsibility                                      |
| ----------------------------------------- | ------------- | --------------------------------------------------- |
| `src/app/globals.css`                     | Modify        | Add new color tokens, update dark/light backgrounds |
| `src/app/[locale]/(public)/layout.tsx`    | Modify        | Load Cinzel font, apply to headings                 |
| `src/components/header/header.tsx`        | Modify        | Parchment texture class on header container         |
| `src/components/header/mobile-header.tsx` | Modify        | Consistent parchment texture                        |
| `src/views/tools/tools.tsx`               | Verify/Modify | All tool cards use Tibia sprites                    |
| `src/views/tools/loot-split.tsx`          | Modify        | Add chest sprite beside textarea label              |
| `src/app/[locale]/not-found.tsx`          | Modify        | Replace placeholder icon with Tibia asset           |
| `public/assets/`                          | Add files     | Download fankit sprites needed                      |

---

## Task 1: Download fankit assets

**Files:**

- Add: `public/assets/Dragon_Lord.gif` (or similar iconic creature)
- Add: `public/assets/Gravestone.gif`
- Add: `public/assets/Flame.gif` (fire/flame for streak)
- Add: `public/assets/Treasure_Chest.gif`

- [ ] **Step 1: Download assets from Tibia fansite or tibia.com**

Tibia game sprites are available at `https://tibia.fandom.com/wiki/` — each creature/item page has a direct `.gif` link.

Download these files and save to `public/assets/`:

```bash
# Dragon Lord (homepage hero)
curl -L "https://tibia.fandom.com/wiki/Special:FilePath/Dragon_Lord.gif" -o public/assets/Dragon_Lord.gif

# Gravestone (404 page)
curl -L "https://tibia.fandom.com/wiki/Special:FilePath/Gravestone.gif" -o public/assets/Gravestone.gif

# Flame (streak indicator)
curl -L "https://tibia.fandom.com/wiki/Special:FilePath/Fire_Field.gif" -o public/assets/Flame.gif

# Treasure Chest (loot split)
curl -L "https://tibia.fandom.com/wiki/Special:FilePath/Treasure_Chest_(Reward).gif" -o public/assets/Treasure_Chest.gif
```

If any URL fails (wiki URLs can change), search `https://tibia.fandom.com/wiki/Dragon_Lord` and find the `.gif` link manually. Alternatively, download from the official Tibia fankit at the URL in the spec.

- [ ] **Step 2: Verify files exist and are non-empty**

```bash
ls -lh public/assets/
```

Expected: all 4 new files present, each > 1KB

- [ ] **Step 3: Commit**

```bash
git add public/assets/
git commit -m "chore: add Tibia fankit sprite assets"
```

---

## Task 2: Add new color tokens to globals.css

**Files:**

- Modify: `src/app/globals.css`

- [ ] **Step 1: Add new color tokens inside `@theme` block**

In `src/app/globals.css`, inside the `@theme { ... }` block (after the existing `--color-tprimary` line), add:

```css
--color-gold: #c9a84c;
--color-forest: #4a7c4e;
--color-magic: #3b5ba5;
```

- [ ] **Step 2: Update `:root` light-mode background to parchment**

In the `:root` block inside `@layer base`, change:

```css
--background: 0 0% 100%;
--card: 0 0% 100%;
--popover: 0 0% 100%;
```

to:

```css
--background: 40 55% 95%; /* #F5EDD6 parchment */
--card: 40 55% 97%;
--popover: 40 55% 97%;
```

- [ ] **Step 3: Update `.dark` background to dungeon dark**

In the `.dark` block, change:

```css
--background: 240 10% 3.9%;
--card: 240 10% 3.9%;
--popover: 240 10% 3.9%;
```

to:

```css
--background: 30 50% 7%; /* #1A1208 dark parchment */
--card: 30 50% 9%;
--popover: 30 50% 9%;
```

- [ ] **Step 4: Verify in browser (both modes)**

Start dev server. Toggle light/dark. Light mode should have a warm parchment tint. Dark mode should be very dark warm brown, not blue-grey.

- [ ] **Step 5: Commit**

```bash
git add src/app/globals.css
git commit -m "feat: update color palette to Tibia medieval theme"
```

---

## Task 3: Load Cinzel font and apply to headings

**Files:**

- Modify: `src/app/[locale]/(public)/layout.tsx`

- [ ] **Step 1: Import Cinzel alongside Inter**

In `src/app/[locale]/(public)/layout.tsx`, the current font import is:

```tsx
import { Inter } from "next/font/google";
const fontSans = Inter({ subsets: ["latin"] });
```

Add Cinzel:

```tsx
import { Inter, Cinzel } from "next/font/google";

const fontSans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const fontDisplay = Cinzel({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "700"],
});
```

- [ ] **Step 2: Apply both font variables to body**

Replace `<body className={fontSans.className}>` with:

```tsx
<body className={`${fontSans.variable} ${fontDisplay.variable} font-sans`}>
```

- [ ] **Step 3: Add font variables to globals.css @theme**

In `src/app/globals.css`, inside `@theme { }`, add:

```css
--font-sans: var(--font-sans);
--font-display: var(--font-display);
```

- [ ] **Step 4: Apply Cinzel to all h1–h3 in globals.css**

At the bottom of `globals.css`, add:

```css
@layer base {
  h1,
  h2,
  h3 {
    font-family: var(--font-display), serif;
  }
}
```

- [ ] **Step 5: Verify in browser**

Page titles (e.g. "Track Your Tibia Character Progress" on homepage, "Tools" on tools page) should render in Cinzel. Body text stays in Inter.

- [ ] **Step 6: Commit**

```bash
git add src/app/\[locale\]/\(public\)/layout.tsx src/app/globals.css
git commit -m "feat: add Cinzel font for medieval display headings"
```

---

## Task 4: Add parchment texture to header

**Files:**

- Modify: `src/components/header/header.tsx`
- Modify: `src/components/header/mobile-header.tsx`

- [ ] **Step 1: Add parchment texture class to desktop header container**

In `src/components/header/header.tsx`, find the outer header container div:

```tsx
<div className="mb-12">
  <div className="flex flex-col md:flex-row justify-center md:justify-between container mx-auto py-6 items-center">
```

Change the outer div to add border and subtle background:

```tsx
<div className="mb-12 border-b border-gold/30 bg-background/95 backdrop-blur-sm">
  <div className="flex flex-col md:flex-row justify-center md:justify-between container mx-auto py-6 items-center">
```

- [ ] **Step 2: Add subtle top border color to mobile header**

In `src/components/header/mobile-header.tsx`, the current top bar is:

```tsx
<div className="flex items-center bg-tprimary p-4 justify-between">
```

Change `bg-tprimary` to use the gold-accented theme:

```tsx
<div className="flex items-center bg-tprimary/90 border-b-2 border-gold/50 p-4 justify-between">
```

- [ ] **Step 3: Verify in browser**

Header should have a subtle separating border. Mobile top bar should have a thin gold bottom border.

- [ ] **Step 4: Commit**

```bash
git add src/components/header/header.tsx src/components/header/mobile-header.tsx
git commit -m "feat: add parchment border styling to headers"
```

---

## Task 5: Add Dragon Lord to homepage hero

**Files:**

- Modify: `src/app/[locale]/(public)/page.tsx` or the homepage view component

- [ ] **Step 1: Find the homepage view**

```bash
cat src/app/\[locale\]/\(public\)/page.tsx
```

Note which view component it renders (likely `HomepageView` or similar in `src/views/`).

- [ ] **Step 2: Read the homepage view**

```bash
cat src/views/dashboard/dashboard.tsx 2>/dev/null || find src/views -name "*.tsx" | head -10
```

Find the file that renders the homepage hero (title + form).

- [ ] **Step 3: Add Dragon Lord beside the hero content**

In the homepage hero section, wrap the existing content and add the Dragon Lord image as a decorative element. The layout should be a flex row on desktop, stacked on mobile:

```tsx
<div className="relative flex flex-col md:flex-row items-center justify-between container mx-auto">
  {/* existing hero content — title, subtitle, form */}
  <div className="flex-1">{/* ... existing content unchanged ... */}</div>
  {/* decorative Dragon Lord — hidden on mobile */}
  <div className="hidden md:block flex-shrink-0">
    <Image
      src="/assets/Dragon_Lord.gif"
      width={128}
      height={128}
      alt=""
      aria-hidden="true"
    />
  </div>
</div>
```

- [ ] **Step 4: Verify in browser at desktop width**

Dragon Lord gif should appear to the right of the hero content. On mobile (< 768px), it should be hidden.

- [ ] **Step 5: Commit**

```bash
git add src/
git commit -m "feat: add Dragon Lord sprite to homepage hero"
```

---

## Task 6: Add chest sprite to loot split

**Files:**

- Modify: `src/views/tools/loot-split.tsx`

- [ ] **Step 1: Find the textarea form field in loot-split.tsx**

```bash
grep -n "session\|Textarea\|label\|Label" src/views/tools/loot-split.tsx | head -20
```

Find the FormField that renders the session textarea.

- [ ] **Step 2: Add chest image and instruction above the textarea**

Inside the FormItem that wraps the session textarea, add before `<FormLabel>`:

```tsx
<div className="flex items-center gap-3 mb-2">
  <Image
    src="/assets/Treasure_Chest.gif"
    width={40}
    height={40}
    alt="Treasure chest"
  />
  <div>
    <p className="text-sm font-medium">{t("form.session.label")}</p>
    <p className="text-xs text-ink">{t("form.session.instruction")}</p>
  </div>
</div>
```

- [ ] **Step 3: Add instruction key to both dictionaries**

In `dictionaries/en.json`, inside `"LootSplitPage.form.session"`, add:

```json
"instruction": "In Tibia: Battlelog → right-click session → Copy"
```

In `dictionaries/pt.json`, inside `"LootSplitPage.form.session"`, add:

```json
"instruction": "No Tibia: Battlelog → clique direito na sessão → Copiar"
```

- [ ] **Step 4: Verify in browser**

Navigate to `/tools/loot-split`. Chest gif and instruction text appear above the textarea.

- [ ] **Step 5: Commit**

```bash
git add src/views/tools/loot-split.tsx dictionaries/
git commit -m "feat: add treasure chest asset and instruction to loot split textarea"
```

---

## Task 7: Update 404 page with Gravestone sprite

**Files:**

- Modify: `src/app/[locale]/not-found.tsx`

- [ ] **Step 1: Replace placeholder icon with Gravestone**

Replace the current content of `src/app/[locale]/not-found.tsx` with:

```tsx
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 gap-6">
      <Image
        src="/assets/Gravestone.gif"
        width={96}
        height={96}
        alt="Gravestone"
      />
      <h1 className="text-4xl font-bold">404 — You Died</h1>
      <p className="text-ink max-w-md">
        This page has respawned somewhere else. Even the bravest adventurers get
        lost in the dungeon.
      </p>
      <Button asChild>
        <Link href="/">Respawn at Home</Link>
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Verify by navigating to a missing route**

Go to `localhost:3000/en/does-not-exist`. Gravestone gif and Tibia-themed message should appear.

- [ ] **Step 3: Commit**

```bash
git add src/app/\[locale\]/not-found.tsx
git commit -m "feat: update 404 page with gravestone sprite and Tibia copy"
```

---

## Task 8: Final visual smoke test

- [ ] **Step 1: Check all success criteria**

| Criterion                          | How to test                                                    |
| ---------------------------------- | -------------------------------------------------------------- |
| Parchment light mode               | Toggle to light — warm parchment background, not pure white    |
| Dark mode cohesion                 | Toggle to dark — warm dark brown, not blue-grey                |
| Cinzel on headings                 | Visit homepage, tools page — h1/h2 titles in serif Cinzel font |
| Dragon Lord on homepage            | Desktop — creature visible right of hero                       |
| Chest on loot split                | `/tools/loot-split` — chest gif visible above textarea         |
| 404 Tibia themed                   | `/en/xyz` — gravestone and Tibia copy                          |
| No generic icons replacing sprites | Tools cards all use `.gif`/`.webp` Tibia sprites               |

- [ ] **Step 2: Check both light and dark mode for each page**

Toggle between modes on: homepage, tools, loot-split, 404. Both should look cohesive.
