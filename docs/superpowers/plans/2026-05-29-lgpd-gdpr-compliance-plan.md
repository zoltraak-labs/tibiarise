# Implementation Plan: LGPD & GDPR Compliance

This plan implements the approved spec for LGPD and GDPR compliance in TibiaRise. It ensures that the cookie banner, tracking scripts, static pages, login notices, and the dashboard export/delete tools are fully built and configured.

---

## Phase 1: Localization & Translations

### Step 1.1: Add translations to translation dictionaries
We will add new keys to:
- `apps/web/dictionaries/pt.json`
- `apps/web/dictionaries/en.json`
- `apps/web/dictionaries/es.json`

The key structures will cover:
- **`CookieConsent`**: Banner descriptions, button texts ("Accept All", "Essential Only", "Customize"), dialog labels, cookie group explanations.
- **`PrivacyPolicy`**: Dynamic JSON paragraph list for the policy.
- **`TermsOfUse`**: Dynamic JSON paragraph list for the terms.
- **`LoginConsent`**: Notice text underneath Google Sign-In button.
- **`Dashboard.SettingsPage.Privacy`**: Labels/descriptions for data export and deletion, alert dialog confirmations.

---

## Phase 2: Static Localized Routes

### Step 2.1: Create Privacy Policy Page
- **File:** `apps/web/src/app/[locale]/(public)/privacy/page.tsx`
- **Logic:** Reads `"PrivacyPolicy"` translate keys, renders header, updated date, intro, and a loop through the list of sections in a beautiful premium `GlowCard`.

### Step 2.2: Create Terms of Use Page
- **File:** `apps/web/src/app/[locale]/(public)/terms/page.tsx`
- **Logic:** Reads `"TermsOfUse"` translate keys, renders titles and paragraphs in a similar structured layout.

---

## Phase 3: Cookie Consent State & UI

### Step 3.1: Create Consent Toggle Dialog
- **File:** `apps/web/src/components/utils/cookie-consent/cookie-preferences-dialog.tsx`
- **Logic:** Renders a shadcn/ui Dialog containing:
  - Toggle 1: Essential Cookies (disabled, always true).
  - Toggle 2: Analytics & Tracking (enabled/disabled).
  - Action buttons: "Save Preferences".

### Step 3.2: Create Floating Cookie Banner
- **File:** `apps/web/src/components/utils/cookie-consent/cookie-consent.tsx`
- **Logic:**
  - A client component loaded at layout level.
  - Checks if the `tibiarise-consent` cookie exists using `cookies-next`.
  - If not, displays the floating glassmorphic banner at the bottom of the page.
  - Handles fast actions: "Accept All" (sets `analytics: true`), "Essential Only" (sets `analytics: false`).
  - Supports opening the `CookiePreferencesDialog` for customizable preferences.

### Step 3.3: Embed Cookie Consent in Layout & Footer
- **File:** `apps/web/src/app/[locale]/(public)/layout.tsx`
  - Mount `<CookieConsent />` at the bottom of the body.
- **File:** `apps/web/src/components/footer/footer.tsx`
  - Add links for "Política de Privacidade", "Termos de Uso" and "Preferências de Cookies" (which programmatically triggers opening the dialog).

---

## Phase 4: Conditional Tracking Integration

### Step 4.1: Create Conditional Google Analytics Component
- **File:** `apps/web/src/components/utils/cookie-consent/conditional-google-analytics.tsx`
- **Logic:** A client-side wrapper checking if the `tibiarise-consent` cookie has `analytics: true`. If so, renders next-third-party's `<GoogleAnalytics />` component.
- **File:** `apps/web/src/app/[locale]/(public)/layout.tsx`
  - Replace the unconditional `<GoogleAnalytics />` with `<ConditionalGoogleAnalytics />`.

### Step 4.2: Update PostHog Provider
- **File:** `apps/web/src/components/utils/posthog.tsx`
  - Check the `tibiarise-consent` cookie value on mount.
  - If consent is missing or false, run `posthog.init` but execute `posthog.opt_out_capturing()` immediately.
  - If consent is true, allow normal initialization.
  - Add window event listener or custom event emitter to handle mid-session opt-in/opt-out toggles and call `posthog.opt_in_capturing()` or `posthog.opt_out_capturing()`.

---

## Phase 5: OAuth Disclaimer

### Step 5.1: Update Header & Sidebar Sign-in Buttons
- **Files:**
  - `apps/web/src/components/header/header.tsx`
  - `apps/web/src/components/layout/desktop-sidebar.tsx`
  - `apps/web/src/components/layout/mobile-bottom-dock.tsx`
- **Logic:** Insert translation key text `"LoginConsent"` below Google Sign-In trigger buttons with active links to the privacy policy and terms page.

---

## Phase 6: User Settings (Export & Delete Actions)

### Step 6.1: Define Server Actions for Privacy Tools
- **File:** `apps/web/src/app/actions/user.ts`
- **Action 1 (`exportUserDataAction`):**
  - Authenticates session.
  - Queries `User`, `Character`, `ProfitEntry`, `VerifyCharacter`, and `PartyMember` associated with the user's ID/email.
  - Returns a sanitized JSON payload.
- **Action 2 (`deleteUserAccountAction`):**
  - Authenticates session.
  - Starts a `$transaction` to cascade delete:
    - PartyDrops/HuntSessions/PartyMembers for user's created parties.
    - User's created parties.
    - User's membership in other parties.
    - User's character profit entries, daily experience records, verify requests.
    - User's characters.
    - User profile record.
  - Returns a success status.

### Step 6.2: Update SettingsView UI
- **File:** `apps/web/src/views/dashboard/settings.tsx`
  - Add a **"Privacy & Personal Data"** section.
  - Mount an **Export Data** button that triggers the JSON blob download on click.
  - Mount a **Delete Account** button that opens a red-themed `AlertDialog` explaining data loss.
  - On confirming deletion, invoke `deleteUserAccountAction`, then call NextAuth's `signOut({ callbackUrl: "/" })` to sign out and redirect.
