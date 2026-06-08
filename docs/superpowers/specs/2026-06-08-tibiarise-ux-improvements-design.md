# Design Specification: TibiaRise UX and Personalization Improvements

*   **Date**: 2026-06-08
*   **Status**: Approved
*   **Topic**: Resolving CipSoft feedback to improve theme toggling, translation coverage, Loot Split usability, and adding Tibia-specific design branding.

---

## 1. Background & Goals

During the review of our supported fansite application, CipSoft provided the following feedback:
1.  **Loot Split Console**: It is confusing where to paste the party hunt log. The input textarea is too dark and only highlights on click.
2.  **Theme Switcher**: Changing the mode (dark/light) does not change the page layout or theme; it remains dark at all times.
3.  **Translations**: Switching languages leaves several elements (like charms and boss mechanics alerts) in Portuguese.
4.  **Broken Links UX**: "Profit Analytics" (Profit Manager) redirects unauthenticated users to the homepage character search without showing why or providing an error.
5.  **Fansite Personality**: The site style and icons feel generic. It needs unique personalization to stand out and support character tracking as the main point.

Our goal is to fix these usability issues and introduce immersive Tibia game-themed touches without modifying the core brand colors and typography.

---

## 2. Technical Bug Fixes & Architecture

### 2.1 Theme Mode Toggle (Tailwind CSS v4 class-selector)
*   **Target**: `apps/web/src/app/globals.css`
*   **Details**: Redefine Tailwind v4's custom dark variant so that it checks for the `.dark` class on the root element (injected by `next-themes`) instead of relying solely on media queries.
*   **Code Addition**:
    ```css
    @import "tailwindcss";
    @custom-variant dark (&:where(.dark, .dark *));
    ```

### 2.2 Dynamic Translation Extraction
*   **Target Files**: `apps/web/src/data/charms.ts`, `apps/web/src/data/boss-templates.ts`, `apps/web/src/views/tools/boss-room.tsx`, and dictionary files (`en.json`, `pt.json`, `es.json`).
*   **Details**:
    *   **Charms**: Replace hardcoded description text with translation keys (e.g. `description: "charms.carnage.description"`). The charm finder component will resolve them dynamically using the `useTranslations` hook.
    *   **Boss Room Alerts & Predefined Bosses**: Translate boss descriptions, mechanic names, and voice alerts dynamically by loading from localized dictionaries.

### 2.3 Auth Redirect UX
*   **Target Files**: `apps/web/src/middleware.ts`, `apps/web/src/components/home/home-search.tsx` (or a page component).
*   **Details**:
    *   Update middleware to redirect unauthenticated requests from `/dashboard/*` to `/?loginRequired=true`.
    *   Add a client-side hook on the homepage that reads `searchParams` and displays a localized, friendly Toast:
        *   **EN**: *"Authentication Required: Please log in with Google to access the Profit Manager and dashboard features."*
        *   **PT**: *"Autenticação Necessária: Faça login com o Google para acessar o Gerenciador de Lucro e os recursos do painel."*
        *   **ES**: *"Autenticación Requerida: Inicie sesión con Google para acceder al Administrador de Ganancias y a las funciones del panel."*

---

## 3. Visual & UX Enhancements

### 3.1 Loot Split Console Redesign
*   **Target**: `apps/web/src/views/tools/loot-split.tsx`
*   **Details**:
    *   Style the paste console with distinct backgrounds for light/dark modes (clean light-gray vs. elevated slate) to give it a card-like identity.
    *   Add a clear 2-step graphic inside the empty input container showing:
        1.  📋 *Copy log from Tibia party analyzer.*
        2.  📥 *Paste log directly here (Ctrl+V).*
    *   Place the `Treasure_Chest.gif` inside the console as an empty state illustration.
    *   Enable persistent focus and hover borders that glow to make the input area's interactivity obvious.

### 3.2 Tibia-Themed Personalization
*   **Target Files**: `apps/web/src/components/home/features-section.tsx`, `apps/web/src/components/characters/character-information.tsx`
*   **Details**:
    *   **Homepage Feature Cards**: Swap generic Lucide icons for high-contrast, polished Tibia graphics:
        *   **XP Tracking**: `XP_Boost.webp`
        *   **Profit Analytics**: `Bar_of_Gold.gif`
        *   **Charm Finder**: `Spying_Eye.webp`
        *   **Loot Splitter**: `Gold_Coin.gif`
        *   **Boss Companion**: `Dragon_Lord.gif`
    *   **Tibia HUD Status Bars**: In the character profile view, design the HP and Mana stat lines to resemble Tibia's classic status HUD bars (Red gloss bar for health, Blue gloss bar for mana) with crisp label overlays.
    *   **Ornate Frames & Emblems**: Use `Panel_ornate.png` or `Panel_dragon.png` in card corners, and frame vocation icons with clean RPG slots.

---

## 4. Testing & Verification

1.  **Theme Test**: Toggle between Dark, Light, and System modes. Verify that utility classes like `dark:text-white` react correctly and that light mode renders high-contrast panels.
2.  **Loot Split Test**: Verify paste console hover animations, steps, graphics, and paste parsing flow.
3.  **Translation Test**: Toggle between Portuguese, English, and Spanish. Verify that charm finder details and boss room mechanic details change languages correctly.
4.  **Redirect UX Test**: Access `/dashboard` without being logged in. Verify the user is redirected to `/` and that the localized error toast is triggered.
