# TibiaRise Redesign: Neo-Minimalist Premium Glass

A complete structural and visual overhaul of the TibiaRise web application. This spec details the design system, global shell layouts, and individual page redesigns, utilizing a highly elevated **Neo-Minimalist Premium Glass** aesthetic while preserving the existing, curated OKLCH color palette.

---

## 🎨 Core Design System & Aesthetic Principles

### 1. Palette Preservation (Midnight Iris)
We are strictly retaining the highly tuned OKLCH color palette defined in `globals.css`:
*   **Background (Indigo-Black):** `oklch(0.08 0.015 260)` (#08090E) — Providing a premium, immersive dark background that reduces eye strain.
*   **Card Base:** `oklch(0.12 0.018 260)` (#0E1017) — Sits above the background with subtle contrast.
*   **Primary (Periwinkle):** `oklch(0.70 0.16 265)` (#818CF8) — Used for active highlights, glow effects, and primary actions.
*   **Secondary (Violet):** `oklch(0.65 0.18 285)` (#A78BFA) — Used for accent graphics, secondary visual indicators, and supporting glows.
*   **Success (Mint):** `oklch(0.72 0.15 150)` (#34D399) — Indicating positive gains, waste recovery, and level advancement.
*   **Destructive (Coral):** `oklch(0.65 0.18 25)` — Used for deaths, active costs, or alerts.

### 2. Neo-Minimalist Glassmorphism (Visual Primitives)
To achieve the premium, modern dashboard feel, we introduce three core design primitives:
*   **Premium Glass Cards (`.glass-premium`):**
    ```css
    background: color-mix(in oklch, var(--card) 45%, transparent);
    backdrop-filter: blur(16px);
    border: 1px solid oklch(0.97 0.005 260 / 0.06);
    box-shadow: 0 12px 40px -10px oklch(0 0 0 / 0.3);
    ```
*   **Ambient Glow Orbs:** Heavy background radial blurs that float behind the glass cards, adding immense depth:
    *   **Periwinkle Orb:** Positioned in top-left sections (`bg-primary/5 rounded-full blur-[120px]`).
    *   **Violet Orb:** Positioned in bottom-right sections (`bg-secondary/5 rounded-full blur-[100px]`).
*   **Active Micro-Animations:**
    *   `hover-lift`: Gentle translation and glow expansion on card hover (`transform: translateY(-2px); transition: all 0.3s ease;`).
    *   `pulse-glow`: Slow pulsing animations for active server statuses or tracking items.

---

## 🏛️ Layout Architecture

The platform transitions to a **Unified Dashboard Shell** across all pages (both public tools and private dashboard layouts), providing an immersive, cohesive app-like experience.

### 1. Desktop Shell (Fixed Glassmorphic Sidebar)
*   **Sidebar Dimension:** Fixed `w-64` on the left.
*   **Styling:** Solid glass border with 12px blur, splitting from content via a subtle border indicator (`border-r border-border/40`).
*   **Active Indicator:** Navigation buttons feature a precise left border highlight (`nav-active-indicator`) in periwinkle-violet gradient, and a soft background highlight.
*   **Integrations:** User profile widget stays embedded at the bottom of the sidebar displaying their next-auth session state, active character, and a quick settings button.

### 2. Mobile Shell (Bottom Floating Glass Dock)
*   **Design:** A highly elevated, rounded glass capsule centered at the bottom of the viewport (`w-[92%] max-w-md mx-auto fixed bottom-5 z-50`).
*   **UX Flow:** Contains four main access nodes: Home, Tools, Rankings, and Profile.
*   **The Drawer System:** Tapping the "Tools" button triggers a smooth slide-up drawer (Vaul bottom sheet) with a blurred backdrop containing deep quick-links for Charm Finder, Loot Split, Compare, and XP Simulator.

---

## 📄 Page-by-Page Redesign Blueprint

### 1. Homepage (`/`)
*   **Centered Search Console:** Replaces asymmetrical left-heavy search with a spacious, centered glass hero console. Search inputs glow periwinkle on focus.
*   **Asymmetric Bento Grid V2:**
    *   *Rising Stars:* A wide grid block showing XP gainers with integrated mini-sparklines charting XP velocity over 24 hours.
    *   *Top Level:* Elevated gold-crown card detailing the peak player with large scale level typography.
    *   *Loot Split / Simulator Quick links:* Compact interactive tiles featuring hover-lifts.

### 2. Loot Split (`/tools/loot-split`)
*   **Visual Participant Deck:** Inputs are wrapped in beautiful separate cards for each player, grouping waste, cash, and loot items with vocation emblems.
*   **Payment Flow Ledger:** The calculation output renders a visual transfer map with glowing mint-green connection arrows indicating the precise bank transfers between players.

### 3. Compare Characters (`/tools/compare-characters`)
*   **Combat Arena Layout:** Side-by-side character panels with an active "VS" badge in the center.
*   **Radar Spider Chart:** Overlays combat stats (Axe, Sword, Dist, Magic Level, Shielding) in a single dynamic spider graph.
*   **Stat Tug-of-War:** Visual meters representing stats. The central split points shift in real-time towards the character with the superior value.

### 4. Experience Simulator (`/tools/experience-simulator`)
*   **Timeline Progress Slider:** Replaces standard number boxes with range-sliding visual paths. Dragging the slider dynamically calculates and highlights level-up targets.
*   **Milestone Unlock Cards:** Target levels glow and fade sequentially as simulator sliders move.

### 5. Charm Finder (`/tools/charm-finder`)
*   **Runic creature cards:** Bestiary creatures styled as medieval card tokens displaying circular charm progress counters and weakness element tags.
*   **Search filter drawer:** A smooth slide-out glass drawer with fast button tags for quick sorting.

### 6. Server Leaderboard (`/world`)
*   **World Status Grid:** Capsule cards tracking PVP styles and active server load percentages.
*   **Podium of Champions:** Elevated visual pedestal displaying the top 3 players of the world with floating level markers and crowns.

### 7. Character Profile (`/character/[name]`)
*   **Vocation Crest Header:** Elevated avatar panel displaying vocation badges and server tags.
*   **Radial Skill Dials:** Skills render as animated circular dials, displaying exact percentage progress indicators when hovered.

### 8. Private Hunt Dashboard & Profit Manager (`/dashboard`)
*   **MMO HUD Interface:** Replaces traditional stats with circular meters indicating active XP/h, waste levels, and group profit splits.
*   **Session Clipboard Parser:** Highly styled, large-input field parsed to give instant visual graphs of team splits, damage metrics, and loot allocations.

---

## 🛠️ Verification & Implementation Plan

### Automated Verification
*   Execute `npm run build` after major component structural shifts to ensure type integrity is maintained under Next.js 15.
*   Perform hydration audits across server-client boundaries to ensure client elements (radar charts, sliders, Vaul drawer sheets) are properly wrapped in hydration-safe environments.

### Manual Verification
*   Test responsive layouts under various viewports (Desktop `1280px` for persistent sidebar, Mobile `390px` for bottom floating glass dock navigation).
