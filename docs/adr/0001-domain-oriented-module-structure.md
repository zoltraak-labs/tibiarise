# ADR-0001: Organize around deep domain modules

- Status: Accepted
- Date: 2026-07-12

## Context

Character Progression, Party Tracking, TibiaData integration, and Boss Room behavior are spread across framework entry points. Rules repeat across cron commands, route handlers, server actions, and views, reducing locality and making those adapters the accidental test surface.

## Decision

We organize behavior by domain. Each domain exposes a narrow interface and hides its implementation. Runtime-specific code remains in adapters at the application edge.

The dependency direction is:

`adapter -> domain interface -> domain implementation`

Domain modules must not import Next.js, Prisma, React, or transport response types. Cross-runtime domain rules belong in `packages/shared/src/domains`. Web-only orchestration belongs in `apps/web/src/domains`; cron adapters consume shared rules.

We introduce the structure incrementally through vertical slices. Existing paths may remain as compatibility adapters during migration.

## Consequences

- Domain interfaces become the primary test surface.
- Prisma and upstream HTTP details remain replaceable adapters.
- Types are owned by the domain that produces them, not collected into a generic shared folder.
- A seam is retained when at least two adapters use it or when an external dependency requires substitution.
