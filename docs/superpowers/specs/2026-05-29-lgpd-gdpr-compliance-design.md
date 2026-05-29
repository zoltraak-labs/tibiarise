# Design Spec: LGPD & GDPR Compliance

- **Status:** Approved
- **Author:** Antigravity (AI Assistant) & gitlherme
- **Date:** 2026-05-29
- **Topic:** LGPD / GDPR Compliance for TibiaRise
- **Spec Path:** `docs/superpowers/specs/2026-05-29-lgpd-gdpr-compliance-design.md`

---

## 1. Objective & Purpose

Ensure the **TibiaRise** fansite is 100% compliant with the Brazilian General Data Protection Law (**LGPD**) and the European Union General Data Protection Regulation (**GDPR**). 

The key requirements are:
1. **Cookie & Tracking Consent:** Users must opt-in to non-essential cookies (PostHog product analytics and Google Analytics tracking) before any tracking scripts are initialized.
2. **Dynamic Policies:** Provide fully internationalized pages for *Privacy Policy* (`/privacy`) and *Terms of Use* (`/terms`) using `next-intl`.
3. **Explicit Consent on Sign-up:** Make users aware of policies when signing in via Google OAuth.
4. **Right to Portability (Data Export):** Enable authenticated users to export all of their personal data in a structured JSON format.
5. **Right to Deletion (Right to be Forgotten):** Allow users to completely and irreversibly delete their accounts and all associated data, resolving all database relationships cleanly through a Prisma transaction.

---

## 2. Core Architecture

The implementation is broken down into three major pillars:

```
┌─────────────────────────────────────────────────────────────────┐
│                    TibiaRise LGPD/GDPR Engine                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌────────────────────────┐             ┌────────────────────┐  │
│  │   CookieConsentState   │────────────>│  Tracking Controls │  │
│  │ (tibiarise-consent)    │             │   - PostHog        │  │
│  └────────────────────────┘             │   - GoogleAnalytics│  │
│                                         └────────────────────┘  │
│  ┌────────────────────────┐             ┌────────────────────┐  │
│  │  Privacy & Terms Pages │             │  User Data Tools   │  │
│  │  - en/pt/es in JSON    │             │   - JSON Export    │  │
│  │  - OAuth Sign-in Info  │             │   - Prisma Trans.  │  │
│  └────────────────────────┘             └────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Pillar 1: Cookie Consent & Tracking Scripts

We will implement a granular consent system stored in a client-readable secure cookie.

### 3.1 Consent Storage (`tibiarise-consent`)
- **Key:** `tibiarise-consent`
- **Mechanism:** Read and written via `cookies-next` (accessible client-side and server-side).
- **Life span:** 365 days.
- **Value Schema:**
  ```typescript
  interface CookieConsent {
    analytics: boolean;  // Consent for PostHog and Google Analytics
    version: number;     // Helps force re-consent if policy version changes
  }
  ```

### 3.2 UI Components
1. **`CookieBanner` (Floating rodapé UI):**
   - Renders at the bottom of public pages if the `tibiarise-consent` cookie is missing.
   - Designed using glassmorphism (`backdrop-blur-md bg-card/60`), glowing borders, and Framer Motion for premium entering animation.
   - Actions:
     - **Accept All:** Sets `analytics: true` and initializes trackers.
     - **Essential Only:** Sets `analytics: false` and skips trackers.
     - **Customize:** Opens the `CookiePreferencesDialog`.
2. **`CookiePreferencesDialog`:**
   - A dialog modal (`Dialog` from shadcn) allowing toggling of the "Analytics & Tracking" category.
   - "Necessary Cookies" toggle is active and locked (disabled).

### 3.3 Dynamic Analytics Loading
1. **Google Analytics Wrapper (`<ConditionalGoogleAnalytics />`):**
   - Replaces the raw `<GoogleAnalytics />` in `apps/web/src/app/[locale]/(public)/layout.tsx`.
   - Listens to the consent cookie state. Dynamically mounts the analytics script only if `analytics === true`.
2. **PostHog Provider (`PostHogProvider` inside `posthog.tsx`):**
   - On load, checks `tibiarise-consent`.
   - If not set or `false`, PostHog is either not initialized at all, or set to `opt_out_capturing()` immediately.
   - If set to `true`, calls `posthog.init(...)` and enables recording.
   - If the user changes preferences mid-session, we trigger `posthog.opt_in_capturing()` or `posthog.opt_out_capturing()` respectively.

---

## 4. Pillar 2: Dynamic Policies & Login Disclaimer

### 4.1 Route Creation
We will create two new routes inside Next.js localized app structure:
- `apps/web/src/app/[locale]/(public)/privacy/page.tsx`
- `apps/web/src/app/[locale]/(public)/terms/page.tsx`

These pages will render structured content read dynamically from localization files.

### 4.2 Translation Content
We will add policy definitions inside:
- `apps/web/dictionaries/pt.json`
- `apps/web/dictionaries/en.json`
- `apps/web/dictionaries/es.json`

Example schema inside `pt.json`:
```json
{
  "PrivacyPolicy": {
    "title": "Política de Privacidade",
    "updatedAt": "Última atualização: 29 de Maio de 2026",
    "introduction": "A sua privacidade é extremamente importante para nós no TibiaRise...",
    "sections": [
      {
        "title": "1. Informações que Coletamos",
        "content": "Coletamos o seu endereço de e-mail fornecido pelo Google Sign-In, além dos nomes dos seus personagens do Tibia que você vincula voluntariamente à sua conta para fins de estatísticas de profit e experiência."
      }
    ]
  }
}
```

### 4.3 Sign-in Notice
We will add a disclaimer directly beneath Google sign-in buttons in `header.tsx`, `desktop-sidebar.tsx`, and `mobile-bottom-dock.tsx`:
> *"Ao fazer login, você concorda com nossos [Termos de Uso](/terms) e nossa [Política de Privacidade](/privacy)."*

---

## 5. Pillar 3: User Privacy Controls (Dashboard)

Inside `apps/web/src/views/dashboard/settings.tsx`, we will add a new **Personal Data & Privacy** section.

### 5.1 Export Data (Right to Portability)
- **Action:** `exportUserDataAction` (defined in server actions).
- **Behavior:**
  1. Validates the current session.
  2. Queries all tables linked to the user's ID or email:
     - `User` profile & settings.
     - `Character` list.
     - `ProfitEntry` history for linked characters.
     - `VerifyCharacter` attempts.
     - `PartyMember` records.
  3. Returns a clean object structure.
  4. On the client side, we create a JSON blob download:
     ```typescript
     const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
     const url = URL.createObjectURL(blob);
     // download trigger ...
     ```

### 5.2 Deletion of Account (Right to be Forgotten)
To ensure database integrity and completely erase user footprint without breaking foreign keys, we will implement a transactional delete sequence in Prisma:

- **Action:** `deleteUserAccountAction` (defined in server actions).
- **Prisma Transaction Sequence (`prisma.$transaction`):**
  ```typescript
  // 1. Gather all party IDs created by this user
  const userParties = await prisma.party.findMany({
    where: { createdBy: userId },
    select: { id: true }
  });
  const partyIds = userParties.map(p => p.id);

  // 2. Cascade delete elements of those parties
  await prisma.partyDrop.deleteMany({ where: { partyId: { in: partyIds } } });
  await prisma.huntSession.deleteMany({ where: { partyId: { in: partyIds } } });
  await prisma.partyMember.deleteMany({ where: { partyId: { in: partyIds } } });
  
  // 3. Delete the parties themselves
  await prisma.party.deleteMany({ where: { id: { in: partyIds } } });

  // 4. Delete the user's memberships in other parties
  await prisma.partyMember.deleteMany({ where: { userId } });

  // 5. Gather character IDs linked to this user
  const userCharacters = await prisma.character.findMany({
    where: { userId },
    select: { id: true }
  });
  const charIds = userCharacters.map(c => c.id);

  // 6. Delete profit and experience records for these characters
  await prisma.profitEntry.deleteMany({ where: { characterId: { in: charIds } } });
  await prisma.dailyExperience.deleteMany({ where: { characterId: { in: charIds } } });

  // 7. Delete character verification logs for this email
  await prisma.verifyCharacter.deleteMany({ where: { userId: userEmail } });

  // 8. Delete the characters themselves
  await prisma.character.deleteMany({ where: { userId } });

  // 9. Delete the User record
  await prisma.user.delete({ where: { id: userId } });
  ```

- **Client Action:**
  1. Displays an `AlertDialog` (red themed) requesting conscious user confirmation.
  2. Calls the Server Action `deleteUserAccountAction`.
  3. Triggers NextAuth `signOut({ callbackUrl: "/" })` client-side to log the user out and redirect them to the home page with a success message.

---

## 6. Implementation Checklist & Target Files

We will implement the tasks in this exact order:

- [ ] **Phase 1: Translation Dictionaries**
  - Update `apps/web/dictionaries/pt.json`, `en.json`, and `es.json` with localized Cookie Consent, Privacy Policy, and Terms of Use text keys.
- [ ] **Phase 2: Localized Static Routes**
  - Create `apps/web/src/app/[locale]/(public)/privacy/page.tsx`
  - Create `apps/web/src/app/[locale]/(public)/terms/page.tsx`
- [ ] **Phase 3: Cookie Banner & Custom Preferences Dialog**
  - Create `CookieBanner` and `CookiePreferencesDialog` components in `apps/web/src/components/utils/cookie-consent/`.
  - Wire state and save preferences in a secure cookie using `cookies-next`.
  - Add "Manage Cookies" trigger in the page footer.
- [ ] **Phase 4: Conditional Script Loading**
  - Implement `<ConditionalGoogleAnalytics />` wrapper component.
  - Modify `posthog.tsx` provider to check cookie consent on mount and react to changes.
- [ ] **Phase 5: OAuth Login Consent Disclaimer**
  - Add agreement text below Google sign-in buttons in header and sidebar components.
- [ ] **Phase 6: Portability & Deletion Engine**
  - Define `exportUserDataAction` and `deleteUserAccountAction` inside `apps/web/src/app/actions/user.ts`.
  - Implement dynamic UI buttons and destructive `AlertDialog` within `apps/web/src/views/dashboard/settings.tsx`.
