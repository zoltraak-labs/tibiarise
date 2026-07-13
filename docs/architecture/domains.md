# Domain module map

| Domain | Deep module | Current adapters | Migration state |
| --- | --- | --- | --- |
| Character Progression | `@tibiarise/shared/character-progression` | experience ingest, streak recalculation, character profile | In progress |
| Party Tracking | `apps/web/src/domains/party-tracking` | server actions, private HTTP routes, public Party route | Planned |
| TibiaData Integration | `packages/shared/src/domains/tibiadata` plus runtime HTTP adapters | cron fetches, Next.js fetches | Planned |
| Boss Room | `apps/web/src/domains/boss-room` | room HTTP routes, Prisma, SSE | Planned |

## Rules

1. Domain modules contain vocabulary and invariants from `CONTEXT.md`.
2. Adapters translate runtime inputs and outputs; they do not duplicate domain decisions.
3. Domain modules accept dependencies through their interface.
4. Tests target the domain interface. Adapter tests cover translation and integration only.
5. Generic `utils`, `models`, and `lib` modules are compatibility locations, not destinations for new domain behavior.
