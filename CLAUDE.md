# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install dependencies (always from root)
npm install

# Generate Prisma Client (required before dev/build)
npm run db:generate

# Development
npm run dev:web        # web app only (Next.js with Turbopack)
npm run dev:cron       # cron service only
npm run dev:live       # Party Live service only (apps/live, port 3001)
npm run dev            # all apps

# Build
npm run build          # full build (runs copy-public.js + turbo build)

# Lint
npm run lint           # check lint and formatting across the repository
npm run lint:fix       # apply safe fixes, import sorting, and formatting

# UI component library (Storybook)
npm run ui:storybook

# Database
npm run db:migrate     # run migrations
npm run db:push        # push schema directly (dev only)

# Add a shadcn component to the web app
cd apps/web && npx shadcn@latest add <component>

# Tests (node:test through tsx, per workspace)
npm test
npm run test:ci        # unit + integration (integration needs TEST_DATABASE_URL)

# Companion desktop app (apps/companion, needs Rust stable)
npm run models --workspace=@tibiarise/companion        # download the OCR models once
npm run tauri dev --workspace=@tibiarise/companion     # run the app (TIBIARISE_SERVER_URL=http://localhost:3000 for a local site)
cd apps/companion && cargo test --workspace            # Rust tests

# Cron commands (apps/cron): seed, cleanup, ownership, renames, backfill
npm run seed --workspace=@tibiarise/cron
```

Experience snapshots and streaks follow `packages/shared/src/domains/server-save` and `character-progression`. Read the module comments before changing how XP is collected or ranked.

## Architecture

Turborepo monorepo with NPM workspaces. Node 24 required.

```
apps/
  web/          # Next.js 15 frontend (deployed to Vercel)
  cron/         # Cron job service (deployed to Coolify/VPS)
  companion/    # Windows tray app (Tauri v2: Rust core + React UI), released by GitHub Actions
  live/         # Always-on Party Live service (companion heartbeats, party presence) for Coolify
packages/
  database/     # Shared Prisma client (PostgreSQL)
  shared/       # Shared TypeScript models and utility functions
  ui/           # Internal design system component library
```

### `@tibiarise/web` (apps/web)

Next.js 15 App Router with:
- **next-intl** for i18n — three locales: `en`, `pt`, `es` (default: `en`). All routes live under `app/[locale]/`.
- **Route groups**: `(private)` routes (dashboard, settings) require auth; `(public)` routes do not. Auth check is enforced in `src/middleware.ts`.
- **next-auth v5** with Google OAuth only. Session user ID is threaded through JWT callbacks in `src/auth.ts`.
- **React Query** (`@tanstack/react-query`) for data fetching in client components. Query hooks live in `src/queries/`.
- **Jotai** and **Zustand** for local/global client state. Stores in `src/stores/`.
- **Zod** for validation schemas in `src/app/schemas/`.

Directory layout inside `apps/web/src/`:
- `app/` — Next.js route files (page.tsx, layout.tsx, API routes)
- `views/` — full-page React components (one per route, imported by page.tsx)
- `components/` — shared UI components organized by feature/domain
- `queries/` — React Query hooks
- `services/` — server-side data access / external API calls
- `models/` — TypeScript types for domain entities
- `stores/` — Zustand and Jotai state
- `lib/utils.ts` — `cn()` helper + Tibia-specific formatters (currency, experience)
- `i18n/routing.ts` — next-intl routing config

### `@tibiarise/ui` (packages/ui)

Internal component library built on Radix UI primitives + Tailwind CSS. Exports from `src/index.ts`. Components wrap shadcn patterns but live here rather than in the app so they can be shared. Storybook is the development environment for this package.

**Design System**: See `DESIGN.md` for the canonical design reference. Key tokens: neutral paper and ink surfaces, indigo brand (`--brand` #8C8DFF), Allo for everything (no mono, no serif; tabular figures for numbers), brand mark of three squares with one stepped up in indigo. Dark mode uses deep ink surfaces (#0D0E10).

### `@tibiarise/database` (packages/database)

Prisma client singleton shared across apps. Schema in `prisma/schema.prisma`. Key models: `Character`, `User`, `DailyExperience`, `ProfitEntry`, `Party`, `PartyMember`.

### `@tibiarise/shared` (packages/shared)

Pure TypeScript — models and utility functions (formatting, calculations). No framework dependencies.

### `@tibiarise/companion` (apps/companion)

A Tauri v2 tray app. It reads the Tibia client's auto screenshots and copied Party Hunt Analyser text, never the game process. See `apps/companion/README.md`.
- `core/` — the Rust logic without the desktop shell (filename parser, folder watcher, local OCR, durable queue, API client, pairing, backfill, clipboard). Unit tests live next to the code.
- `src-tauri/` — the shell: tray, windows, commands, and the background runtime.
- `src/` — the React windows (pairing, status, hunt popup). Plain CSS with the Redesign's dark tokens.
- It talks to `apps/web` through `/api/companion/*` with a device token from the pairing flow.

## Key Conventions

- **Path alias**: `@/` maps to `apps/web/src/` in the web app.
- **Styling**: Tailwind CSS v4 with `cn()` from `@/lib/utils`. Components from `@tibiarise/ui` preferred over inline shadcn.
- **External data**: Tibia game data is fetched from the TibiaData API (external). Internal data goes through Prisma/PostgreSQL.
- **Feature specs**: Active feature planning lives in `.specs/features/`. Project decisions are logged in `.specs/STATE.md`.
- **Request budget**: anything that calls the server on its own (polling, heartbeats, retries, crons, ISR, sitemaps, SSE, the companion) states its requests per user per hour and the total at 50 users × 4 h/day in the PR (see `.github/pull_request_template.md`). On Vercel every request is a billed invocation and most hit the shared Postgres on the VPS. Clients poll only while someone looks, back off on errors, obey `Retry-After`, and take their interval from the server. A desktop release cannot be hotfixed, so its pace must be changeable from the server (see `@tibiarise/shared/companion-live`).
