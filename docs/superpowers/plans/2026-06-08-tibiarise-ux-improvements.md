# TibiaRise UX and Personalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix critical UX bugs (theme selector, translation gaps, unnotified redirect) and add custom Tibia branding elements to make the website feel like a specialized gaming fansite.

**Architecture:** Redefine the Tailwind v4 custom dark variant in globals.css, leverage next-intl translation dictionaries to remove hardcoded Portuguese strings, update Next.js middleware and home search components to coordinate unauthorized redirect alerts, and redesign Loot Split & Character profile widgets using game assets.

**Tech Stack:** Next.js 15, React, Tailwind CSS v4, next-intl, next-themes, Lucide icons, Sonner.

---

## File Structure

The following files will be created or modified:
*   `apps/web/src/app/globals.css` — Redefine dark variant and adjust dark theme background/card variables.
*   `apps/web/src/middleware.ts` — Append login required parameter to unauthenticated redirects.
*   `apps/web/src/components/home/home-search.tsx` — Add check for redirect query parameter and trigger a Sonner toast.
*   `apps/web/src/components/home/features-section.tsx` — Replace generic Lucide icons with local Tibia item graphics.
*   `apps/web/src/views/tools/loot-split.tsx` — Redesign the log input textarea, empty-state placeholder instructions, and active glows.
*   `apps/web/src/data/charms.ts` — Migrate charm descriptions to translation keys.
*   `apps/web/src/data/boss-templates.ts` — Migrate boss mechanics alerts to translation keys.
*   `apps/web/src/views/tools/boss-room.tsx` — Localize interact audio warning text.
*   `apps/web/dictionaries/en.json`, `pt.json`, `es.json` — Add translation entries for all charms, boss mechanics, redirect warning toasts, and Loot Split helper labels.

---

### Task 1: Theme Selector Fix

**Files:**
*   Modify: `apps/web/src/app/globals.css:1-20`

- [ ] **Step 1: Define selector-based dark variant in globals.css**

Redefine the `@custom-variant dark` in `apps/web/src/app/globals.css` immediately after the `@import "tailwindcss"` statement to support next-themes:

```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:where(.dark, .dark *));
```

- [ ] **Step 2: Adjust background and card variables for higher contrast**

Modify the variables in `apps/web/src/app/globals.css` (lines 73-77) to soften the dark background and enhance element contrast:

```css
  --background: oklch(0.15 0.01 250); /* Soft elevated slate-charcoal */
  --foreground: oklch(0.97 0.005 250);

  --card: oklch(0.21 0.015 250); /* Brighter card for clean definition */
```

- [ ] **Step 3: Verify theme toggle behavior**

1. Run: `npm run dev:web` or `npm run dev` from the workspace root.
2. Open `http://localhost:3000` in your browser.
3. Use the theme selector dropdown in the header to switch between "Dark", "Light", and "System".
4. Expected: The page successfully transitions to a clean light-gray theme in "Light" mode, and dark mode UI elements have distinct card boundaries.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/globals.css
git commit -m "fix: resolve tailwind v4 class-selector dark mode and adjust contrast"
```

---

### Task 2: Language Selector & Translations Extraction

**Files:**
*   Modify: `apps/web/dictionaries/en.json`
*   Modify: `apps/web/dictionaries/pt.json`
*   Modify: `apps/web/dictionaries/es.json`
*   Modify: `apps/web/src/data/charms.ts`
*   Modify: `apps/web/src/data/boss-templates.ts`
*   Modify: `apps/web/src/views/tools/boss-room.tsx`
*   Modify: `apps/web/src/components/characters/badges.tsx`

- [ ] **Step 1: Add translations to dictionaries**

Add the translations under namespaces in `apps/web/dictionaries/en.json`, `pt.json`, and `es.json`:

*For `en.json`:*
```json
  "Charms": {
    "carnage": "Killing a creature has a chance to deal area Physical Damage.",
    "curse": "Your attack curses the creature, dealing Death Damage.",
    "divineWrath": "Your attack has a chance to deal Holy Damage.",
    "dodge": "Dodges an attack without taking damage.",
    "enflame": "Your attack burns the creature, dealing Fire Damage.",
    "freeze": "Your attack freezes the creature, dealing Ice Damage.",
    "lowBlow": "Adds critical hit chance.",
    "overpower": "Chance to deal damage based on character's total health.",
    "overflux": "Chance to deal damage based on character's total mana.",
    "parry": "Reflects received damage back to the attacker.",
    "poison": "Your attack poisons the creature, dealing Earth Damage.",
    "savageBlow": "Adds extra critical damage.",
    "wound": "Your attack wounds the creature, dealing Physical Damage.",
    "zap": "Your attack electrocutes the creature, dealing Energy Damage."
  },
  "BossRoom": {
    "interactWarning": "Browsers require you to interact with the page before playing spoken audio alerts."
  }
```

*For `pt.json`:*
```json
  "Charms": {
    "carnage": "Matando uma criatura tem chance de causar Physical Dano em área.",
    "curse": "Seu ataque amaldiçoa a criatura causando Death Damage.",
    "divineWrath": "Seu ataque tem chance de causar Holy Damage.",
    "dodge": "Esquiva de um ataque sem sofrer dano.",
    "enflame": "Seu ataque queima a criatura causando Fire Damage.",
    "freeze": "Seu ataque congela a criatura causando Ice Damage.",
    "lowBlow": "Adiciona chance de ataque crítico.",
    "overpower": "Chance de causar dano baseado na vida total do personagem.",
    "overflux": "Chance de causar dano baseado na mana total do personagem.",
    "parry": "Reflecte dano recebido para o agressor.",
    "poison": "Seu ataque envenena a criatura causando Earth Damage.",
    "savageBlow": "Adiciona dano crítico extra.",
    "wound": "Seu ataque fere a criatura causando Physical Damage.",
    "zap": "Seu ataque eletrocuta a criatura causando Energy Damage."
  },
  "BossRoom": {
    "interactWarning": "Os navegadores exigem que você interaja com a página antes que ela possa falar áudios."
  }
```

*For `es.json`:*
```json
  "Charms": {
    "carnage": "Matar a una criatura tiene la probabilidad de infligir Daño Físico en área.",
    "curse": "Tu ataque maldice a la criatura infligiendo Daño de Muerte.",
    "divineWrath": "Tu ataque tiene la probabilidad de infligir Daño Sagrado.",
    "dodge": "Esquiva un ataque sin recibir daño.",
    "enflame": "Tu ataque quema a la criatura infligiendo Daño de Fuego.",
    "freeze": "Tu ataque congela a la criatura infligiendo Daño de Hielo.",
    "lowBlow": "Añade probabilidad de golpe crítico.",
    "overpower": "Probabilidad de infligir daño basado en la salud total del personaje.",
    "overflux": "Probabilidad de infligir daño basado en el maná total del personaje.",
    "parry": "Refleja el daño recibido de vuelta al atacante.",
    "poison": "Tu ataque envenena a la criatura infligiendo Daño de Tierra.",
    "savageBlow": "Añade daño crítico adicional.",
    "wound": "Tu ataque hiere a la criatura infligiendo Daño Físico.",
    "zap": "Tu ataque electrocuta a la criatura infligiendo Daño de Energía."
  },
  "BossRoom": {
    "interactWarning": "Los navegadores requieren que interactúes con la página antes de reproducir alertas de audio."
  }
```

- [ ] **Step 2: Replace hardcoded strings in charms.ts**

Update `apps/web/src/data/charms.ts` to map translations dynamically:

```typescript
export const CHARMS: Charm[] = [
  {
    name: "Carnage",
    type: "Damage",
    element: "Physical",
    description: "Charms.carnage",
    image: "/assets/charms/Carnage_Icon.gif",
  },
  {
    name: "Curse",
    type: "Damage",
    element: "Death",
    description: "Charms.curse",
    image: "/assets/charms/Curse_Icon.gif",
  },
  // Apply this pattern (description: "Charms.key") to all charms in this file...
];
```

- [ ] **Step 3: Update badges.tsx / Charm Finder component**

Update `apps/web/src/components/characters/badges.tsx` or similar components where `charm.description` is output to render localized description:
```typescript
const t = useTranslations();
// when rendering description:
t(charm.description)
```

- [ ] **Step 4: Update boss templates voice alerts and descriptions**

Ensure mechanics voice alerts and custom room warnings in `apps/web/src/views/tools/boss-room.tsx` (line 313) use the translation hook:
```typescript
const t = useTranslations("BossRoom");
// Replace text with:
t("interactWarning")
```

- [ ] **Step 5: Verify localization updates**

1. Open Charm Finder page: `http://localhost:3000/tools/charm-finder`
2. Switch language using the Globe Icon header dropdown to English, Spanish, and Portuguese.
3. Expected: Charm descriptions translate fully according to the selected language.

- [ ] **Step 6: Commit**

```bash
git add apps/web/dictionaries/ apps/web/src/data/charms.ts apps/web/src/views/tools/boss-room.tsx
git commit -m "feat: localize charms data, boss room alerts, and warnings"
```

---

### Task 3: Auth Redirect UX and Toast Notifications

**Files:**
*   Modify: `apps/web/src/middleware.ts`
*   Modify: `apps/web/src/components/home/home-search.tsx`
*   Modify: `apps/web/dictionaries/en.json`, `pt.json`, `es.json`

- [ ] **Step 1: Update redirect URL in middleware.ts**

Modify `apps/web/src/middleware.ts` around line 15:
```typescript
    if (!session) {
      return NextResponse.redirect(new URL("/?loginRequired=true", request.url));
    }
```

- [ ] **Step 2: Add redirect warnings to translation files**

Under `Homepage` namespace, add a `redirects` key:
```json
  "redirects": {
    "loginRequired": "Authentication Required: Please log in with Google to access the Profit Manager and dashboard features."
  }
```
*(Translate accordingly in `pt.json` and `es.json`)*

- [ ] **Step 3: Trigger toast check on homepage load**

Update `apps/web/src/components/home/home-search.tsx`:
```typescript
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

export function HomeSearch({ locale }: { locale: string }) {
  const t = useTranslations("Homepage");
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (searchParams.get("loginRequired") === "true") {
      toast.error(t("redirects.loginRequired") || "Authentication required. Please log in.");
      // Clean query params to prevent toast repeating on refresh
      router.replace("/");
    }
  }, [searchParams, t, router]);
  
  // Existing render details...
}
```

- [ ] **Step 4: Verify redirect toast notification**

1. Ensure you are logged out.
2. Manually enter URL `http://localhost:3000/dashboard` or `http://localhost:3000/dashboard/profit-manager`.
3. Expected: Automatically redirected to the homepage `/` and a warning toast is displayed in the bottom-right corner.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/middleware.ts apps/web/src/components/home/home-search.tsx apps/web/dictionaries/
git commit -m "feat: add auth redirect query param and localized login warning toast"
```

---

### Task 4: Loot Split Console Redesign

**Files:**
*   Modify: `apps/web/src/views/tools/loot-split.tsx`
*   Modify: `apps/web/dictionaries/en.json`, `pt.json`, `es.json`

- [ ] **Step 1: Add helper text translations**

Under `LootSplitPage` in dictionaries, add labels for the helper guidelines:
```json
  "form": {
    "session": {
      "step1": "1. Copy log from Tibia party analyzer",
      "step2": "2. Paste log here or click Paste button"
    }
  }
```

- [ ] **Step 2: Refactor LootSplitView Input Pane**

Modify `apps/web/src/views/tools/loot-split.tsx` around line 180 to design the elevated slate card with step instructions and `Treasure_Chest.gif` when empty:

```typescript
  const sessionLogValue = form.watch("session");

  // Inside layout:
  <div className="relative group/console flex flex-col justify-center items-center">
    <div className="absolute -inset-0.5 bg-gradient-to-r from-primary to-secondary rounded-2xl opacity-20 group-hover/console:opacity-40 blur transition duration-500" />
    <Textarea
      className="relative min-h-[260px] w-full rounded-2xl border-2 border-dashed border-primary/50 bg-card/60 focus:bg-card focus:border-primary text-xs font-mono p-4 resize-none transition-all duration-300 placeholder:text-transparent shadow-inner outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      placeholder="Paste session log here..."
      {...field}
      onPaste={(e) => handlePasteSessionData(e.clipboardData.getData("text"))}
    />
    
    {!sessionLogValue && (
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4 space-y-3 text-center">
        <Image
          src="/assets/Treasure_Chest.gif"
          alt="Treasure Chest"
          width={64}
          height={64}
          className="opacity-75 animate-pulse"
        />
        <div className="space-y-1">
          <p className="text-xs font-bold text-foreground/80">{t("form.session.step1")}</p>
          <p className="text-[11px] text-muted-foreground">{t("form.session.step2")}</p>
        </div>
      </div>
    )}
  </div>
```

- [ ] **Step 3: Verify Loot Split console visual cues**

1. Go to `http://localhost:3000/tools/loot-split`.
2. Confirm the textarea contains the animated chest GIF and clear step instructions when empty.
3. Hover over it. Expected: Border transitions from indigo to a vibrant gradient glow.
4. Paste a valid party log. Expected: Graphics hide and parsing succeeds.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/views/tools/loot-split.tsx apps/web/dictionaries/
git commit -m "feat: redesign loot split paste console with game assets and guides"
```

---

### Task 5: Homepage Features & RPG Personalization

**Files:**
*   Modify: `apps/web/src/components/home/features-section.tsx`
*   Modify: `apps/web/src/components/characters/character-information.tsx`

- [ ] **Step 1: Replace feature card Lucide icons on homepage**

Modify `apps/web/src/components/home/features-section.tsx` to display local Tibia GIFs and images instead of Lucide SVGs:

```typescript
import Image from "next/image";

// Modify features definition:
const features = [
  {
    image: "/assets/XP_Boost.webp",
    title: t("xpTracking.title"),
    description: t("xpTracking.description"),
    href: "/dashboard",
  },
  {
    image: "/assets/Bar_of_Gold.gif",
    title: t("profitAnalytics.title"),
    description: t("profitAnalytics.description"),
    href: "/dashboard/profit-manager",
  },
  {
    image: "/assets/Spying_Eye.webp",
    title: t("charmFinder.title"),
    description: t("charmFinder.description"),
    href: "/tools/charm-finder",
  },
  {
    image: "/assets/Gold_Coin.gif",
    title: t("lootSplitter.title"),
    description: t("lootSplitter.description"),
    href: "/tools/loot-split",
  },
  {
    image: "/assets/Dragon_Lord.gif",
    title: t("bossCompanion.title"),
    description: t("bossCompanion.description"),
    href: "/tools/boss-companion",
  },
  // Keep regular Lucide icons for other support features if needed, or wrap all in an image rendering block.
];
```

Update the render block:
```typescript
  <div className="relative z-10 w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 shadow-sm overflow-hidden p-2">
    {feature.image ? (
      <Image
        src={feature.image}
        alt={feature.title}
        width={36}
        height={36}
        className="object-contain"
      />
    ) : (
      <feature.icon className="w-8 h-8 text-primary" />
    )}
  </div>
```

- [ ] **Step 2: Add HP/Mana HUD bars & Ornate frame details to Character Profile**

Modify the status displays in `apps/web/src/components/characters/character-information.tsx`:
*   Add a solid glossy **Red bar** for Health.
*   Add a solid glossy **Blue bar** for Mana.
*   Apply the `backgroundImage: url('/assets/borders/Panel_ornate.png')` or `Panel_dragon.png` styling as a subtle backdrop overlay decoration.

- [ ] **Step 3: Verify personalization features**

1. Go to homepage. Expected: Icons for XP Tracking, Profit, Charm Finder, Loot Split, and Boss Companion are shown as genuine animated/pixel-art Tibia graphics.
2. Perform a character search. Expected: Character profile card features Tibia HUD status indicators (Red Health/Blue Mana progress bars) and ornate graphic borders.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/home/features-section.tsx apps/web/src/components/characters/character-information.tsx
git commit -m "feat: customize homepage cards and character profiles with Tibia HUD and assets"
```
