# Implementation Plan: TibiaRise Supported Fansite Improvement Strategy

This plan details the steps to execute the approved design strategy, ensuring we fix all bugs, improve accessibility, and integrate the branding elements successfully.

---

## Phase 1: Asset Migration & Vocation Branding

### 1.1 Copy Fankit Assets to Project Public Folders
*   **Target Files**:
    *   `TibiaFankit/Illustrations/Isolated/vocations_druid.png`
    *   `TibiaFankit/Illustrations/Isolated/vocations_knight.png`
    *   `TibiaFankit/Illustrations/Isolated/vocations_paladin.png`
    *   `TibiaFankit/Illustrations/Isolated/vocations_sorcerer.png`
    *   `TibiaFankit/Overlays/Panel_ornate.png`
    *   `TibiaFankit/Overlays/Panel_dragon.png`
*   **Action**: Create the target folders if they do not exist and copy these assets.
    *   Create `apps/web/public/assets/vocations/` and copy the vocation files there.
    *   Create `apps/web/public/assets/borders/` and copy the panels there.

### 1.2 Update Character Vocation Display
*   **Target File**: Dashboard views (`apps/web/src/components/dashboard/` or `@/views/dashboard/dashboard.tsx`).
*   **Action**: Locate character lists. Replace generic Lucide icons with authentic vocation portraits. Map character vocations (e.g. "Knight", "Elite Knight" to `vocations_knight.png`).

---

## Phase 2: Theme System & Accessibility Repairs

### 2.1 Unlock Theme Mode Toggle
*   **Target File**: `apps/web/src/components/utils/providers/providers.tsx`
*   **Action**:
    *   Remove `forcedTheme="dark"` from the `<ThemeProvider>` element.
    *   Ensure `defaultTheme="system"` is set or kept as `"dark"` while allowing user overrides.

### 2.2 Implement High-Accessibility Light Mode CSS Variables
*   **Target File**: `apps/web/src/app/globals.css`
*   **Action**:
    *   Define `:root` (Light mode) color tokens with high contrast (Alabaster Parchment warm colors).
    *   Establish contrasting primary (`#3B82F6` or `oklch(0.45 0.18 265)`) and success indicators.
    *   Ensure outline variables offer clear focus rings on elements.

---

## Phase 3: Language Switching & Routing Repairs

### 3.1 Preserve Current Route in Language Selector
*   **Target File**: `apps/web/src/components/language-selector/language-selector.tsx`
*   **Action**:
    *   Import `usePathname` and `useRouter` from `@/i18n/routing`.
    *   Replace `router.push("/" + value)` with `router.replace(pathname, { locale: value })` to retain tool context.

### 3.2 Update Middleware Matcher for Tools Routing
*   **Target File**: `apps/web/src/middleware.ts`
*   **Action**:
    *   Update `config.matcher` to intercept all pages (`matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"]`).
    *   Ensure language redirects trigger correctly on deep URLs like `/tools/loot-split`.

### 3.3 Fix Profit Analytics Homepage Card Link
*   **Target File**: `apps/web/src/components/home/features-section.tsx`
*   **Action**: Change the feature entry link from `href: "/dashboard"` to `href: "/dashboard/profit-manager"`.

---

## Phase 4: Loot Splitter Console Redesign & Translations

### 4.1 Apply Glowing Dotted Console Style
*   **Target File**: `apps/web/src/views/tools/loot-split.tsx`
*   **Action**:
    *   Redesign input card container to use `border-2 border-dashed border-primary/45 bg-primary/5 shadow-inner` to look like a designated console terminal.
    *   Add an active animated glowing pulsing indicator (`pulse-glow`) to the border so it stands out prominently.

### 4.2 Implement One-Click Clipboard Paste Action
*   **Target File**: `apps/web/src/views/tools/loot-split.tsx`
*   **Action**:
    *   Add a prominent `[ 📋 Paste from Clipboard ]` button inside the console wrapper.
    *   Write the asynchronous `handleClipboardPaste` helper using `navigator.clipboard.readText()`.
    *   Handle permissions blocks gracefully with friendly toast error handling.

### 4.3 Externalize Hardcoded Fallback Texts
*   **Target Files**:
    *   `apps/web/src/views/tools/loot-split.tsx`
    *   `apps/web/dictionaries/en.json`
    *   `apps/web/dictionaries/pt.json`
    *   `apps/web/dictionaries/es.json`
*   **Action**: Remove hardcoded English strings from `loot-split.tsx` and move them into the dictionary translations files under key namespaces. Ensure language toggle updates all components.

---

## Phase 5: Verification & Testing Checklist

1.  **Light Mode Review**: Switch to light mode and verify high text readability against all element backgrounds.
2.  **Language Preserves**: Navigate to `/tools/loot-split` and switch languages to confirm it doesn't redirect to the homepage.
3.  **Loot Split Paste console**: Verify the input card stands out visually and the Paste from Clipboard button populates the split properly.
4.  **Homepage links**: Confirm clicking the Profit Analytics feature takes the user directly to the Profit Manager.
