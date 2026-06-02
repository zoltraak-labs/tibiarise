# Design Spec: TibiaRise Supported Fansite Improvement Strategy

This document outlines the design specification and engineering plan to resolve the feedback received from the Tibia Fansite Support team (Rejana) and prepare the application for a successful re-evaluation.

---

## 1. Context & Objectives

TibiaRise was rejected for the Supported Fansite program due to three core areas of concern:
1. **Lack of Visual Personality**: The branding feels generic, and the main feature (character tracking) does not stand out or have a unique visual style.
2. **Loot Splitter UI Confusion**: The log paste area is dark, lacks contrast, and is hard to distinguish unless selected.
3. **Technical Systems Flaws**:
   - The theme toggle does not work (it remains dark at all times).
   - Language switching is buggy, resets path navigation to the home page, and some areas remain in the wrong language (Portuguese/English mixed).
   - The "Profit Analytics" feature card links to character tracking (`/dashboard`) instead of the actual profit manager (`/dashboard/profit-manager`).

Our goal is a **Classic Modern Fusion** makeover: preserving our premium, high-performance web app structure while enriching it with official Tibia fankit elements, gamified inputs, and bulletproof accessibility across both Light and Dark modes.

---

## 2. Branding & Visual Makeover (Tibia Fankit Integration)

To establish an authentic, memorable gaming connection, we will import official assets from the user's `TibiaFankit` folder and apply them selectively as high-contrast overlays and decorations.

### A. Asset Migration
*   **Vocation Portraits**: Copy `vocations_knight.png`, `vocations_paladin.png`, `vocations_sorcerer.png`, and `vocations_druid.png` from `C:\Users\Guih\Downloads\TibiaFankit\Illustrations\Isolated\` to `apps/web/public/assets/vocations/`.
*   **Decorative Borders**: Copy `Panel_ornate.png` and `Panel_dragon.png` from `C:\Users\Guih\Downloads\TibiaFankit\Overlays\` to `apps/web/public/assets/borders/`.

### B. Character Profiles & Dashboard Overhaul
*   **Official Vocation Icons**: In `DashboardView` and character profile views, replace simple Lucide icons (like sword, book, shield) with the detailed, authentic fankit vocation portraits.
*   **Ornate Panel Headers**: Use `Panel_ornate.png` as a custom background border-image or decoration on the character profile banner to immediately signal a premium medieval game companion style.
*   **Visual Highlights**: Add thematic colored shadows corresponding to Tibia's signature elements (e.g., gold for XP status, emerald green for character mana/life, deep blue for magic status).

---

## 3. High-Accessibility Light & Dark Theme Strategy

Our analysis revealed that `globals.css` **only** contains color variables under the `.dark` class, meaning light mode was completely unstyled and broken, which is why `forcedTheme="dark"` was hardcoded in `providers.tsx`. 

We will remove the forced lock and establish a gorgeous, highly accessible color system.

```mermaid
graph TD
    A[Remove forcedTheme='dark' in providers.tsx] --> B[Define :root Light Mode variables in globals.css]
    B --> C[Establish >4.5:1 High Contrast Ratio]
    C --> D[Add visible active focus borders to both modes]
```

### A. CSS Color Variables (`apps/web/src/app/globals.css`)
We will define `:root` (Light Mode) with warm, high-contrast, paper-like variables (Alabaster Parchment theme) to provide incredible readability without eye strain:

```css
:root {
  /* Light Mode - Alabaster Parchment Theme */
  --background: oklch(0.98 0.005 60); /* Soft warm off-white #FAFAF9 */
  --foreground: oklch(0.20 0.01 60);  /* Deep readable charcoal-brown #2D2C2A */

  --card: oklch(1.0 0 0);             /* Perfect clean white #FFFFFF */
  --card-foreground: oklch(0.20 0.01 60);

  --popover: oklch(1.0 0 0);
  --popover-foreground: oklch(0.20 0.01 60);

  /* Refined, high-contrast brand colors (>4.5:1 contrast ratio) */
  --primary: oklch(0.45 0.18 265);    /* Solid Royal Blue #3B82F6 */
  --primary-foreground: oklch(0.98 0.005 60);

  --secondary: oklch(0.40 0.16 295);  /* Deep Imperial Purple #7C3AED */
  --secondary-foreground: oklch(0.98 0.005 60);

  --success: oklch(0.45 0.14 145);    /* Dark Forest Green (Very readable) */
  --success-foreground: oklch(1.0 0 0);

  --warning: oklch(0.48 0.13 70);     /* Dark Amber */
  --warning-foreground: oklch(1.0 0 0);

  --destructive: oklch(0.50 0.18 25); /* High-contrast Crimson Red */
  --destructive-foreground: oklch(0.98 0.005 60);

  --muted: oklch(0.94 0.01 60);       /* Soft beige-gray #EFEFEF */
  --muted-foreground: oklch(0.45 0.01 60);

  --accent: oklch(0.94 0.01 60);
  --accent-foreground: oklch(0.20 0.01 60);

  --border: oklch(0.85 0.01 60);      /* Clearly visible border dividers */
  --input: oklch(0.85 0.01 60);
  --ring: oklch(0.45 0.18 265);

  --sidebar: oklch(0.96 0.005 60);
  --sidebar-foreground: oklch(0.20 0.01 60);
  --sidebar-primary: oklch(0.45 0.18 265);
  --sidebar-primary-foreground: oklch(0.98 0.005 60);
  --sidebar-accent: oklch(0.92 0.01 60);
  --sidebar-accent-foreground: oklch(0.20 0.01 60);
  --sidebar-border: oklch(0.85 0.01 60);
  --sidebar-ring: oklch(0.45 0.18 265);

  /* Gradient Variables - Light Mode */
  --card-gradient-start: oklch(1.0 0 0);
  --card-gradient-end: oklch(0.97 0.005 60);

  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.04), 0 4px 6px -2px rgba(0, 0, 0, 0.02);
  --shadow-premium: 0 12px 30px -10px rgba(0, 0, 0, 0.08);
  --shadow-soft: 0 6px 20px -8px rgba(0, 0, 0, 0.05);
}
```

### B. Accessiblity Refinements
*   **Border Highlighting**: The border variable `--border` will be darkened in dark mode and lightened in light mode, but always maintained above contrast ratios. Interactive elements (like buttons, dropdowns, inputs) will receive an active focus ring `focus-visible:ring-2 focus-visible:ring-primary` and a glowing shadow effect when active.
*   **Active Borders**: Make sure elements in light mode stand out by utilizing defined shadows instead of purely relying on extremely thin dark borders.

---

## 4. Loot Splitter UI Remodel

To turn the confusing text-box input into a clean, inviting "console" control deck:

### A. The Console Card Layout
*   We will replace the basic `<Textarea>` box with an interactive **"Console Card"**:
    *   **Border styling**: Apply a thick, semi-transparent dashed/dotted border (`border-2 border-dashed border-primary/50 bg-primary/5`) that stands out on page load.
    *   **Active pulsing indicator**: Add a pulsing glow indicator (`pulse-glow`) that lets the user know this is the *active paste zone*.
    *   **Drag/Drop & Paste visual cues**: Display a prominent clipboard icon and instruction text: *"Paste Tibia Party Analyzer Log here"*.

### B. Clipboard Automation Action
*   Integrate a dedicated button: `[ 📋 Paste from Clipboard ]` above the text field.
*   **Behavior**: When clicked, the application will invoke `navigator.clipboard.readText()`. If granted permission, it will parse the text and split the loot instantly without requiring manual keyboard actions.
*   If clipboard permission is rejected, gracefully handle the error and toast a message: *"Clipboard access blocked. Please use Ctrl+V (or Cmd+V) to paste directly."*

### C. Eliminate Hardcoded Fallbacks
*   Remove every single hardcoded English fallback string from `loot-split.tsx` (such as `"Active Hunters"`, `"Recommended Bank Transfers"`, `"Split is perfectly balanced"`, etc.).
*   Register all correct translations in `/dictionaries/en.json`, `/dictionaries/pt.json`, and `/dictionaries/es.json`.
*   Reference them in the file strictly using `t("key")`.

---

## 5. System Routing & Technical Alignment

### A. Preserve Path on Language Switch
Currently, `LanguageSelector` performs `router.push('/' + value)`, booting the user to the home page on language switch. We will utilize the localized `usePathname` and `useRouter` from `@/i18n/routing` to change the language seamlessly while remaining on the same page.

```typescript
// Replace:
// import { useRouter } from "next/navigation";
// router.push(`/${value}`);

// With:
import { usePathname, useRouter } from "@/i18n/routing";
const pathname = usePathname();
const router = useRouter();
router.replace(pathname, { locale: value });
```

### B. Middleware URL Interception Matcher
The middleware config currently only intercepts `["/", "/(pt|en|es)/:path*", "/dashboard/:path*"]`. Routes like `/tools/loot-split` bypass it completely, causing localized path routing failure. We will expand the matcher to support **all** non-API/non-asset routes.

```typescript
export const config = {
  // Catch all internationalized routing paths dynamically
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
```

### C. Correct Homepage Links
In `features-section.tsx`, map the "Profit Analytics" feature card `href` correctly to `/dashboard/profit-manager` instead of `/dashboard`.

---

## 6. Verification and Testing Criteria

To guarantee our updates meet Rejana's high standards before re-submitting:
1.  **A11y Theme Switching**: Check that switching to Light mode renders highly legible dark charcoal-brown text on a clean, soft warm alabaster parchment background. Verify all buttons, borders, and inputs are easily visible.
2.  **Language Continuity**: Visit `/tools/loot-split` in English, switch the flag to Spanish or Portuguese, and ensure you remain on `/es/tools/loot-split` or `/pt/tools/loot-split` with the inputs fully translated.
3.  **Loot Split Drop Console**: Ensure the console input area is instantly recognizable with the glowing dotted borders. Test clipboard button pasting.
4.  **Route and Link Verification**: Ensure clicking "Profit Analytics" on the homepage takes a logged-in user straight to the Profit Manager page.
