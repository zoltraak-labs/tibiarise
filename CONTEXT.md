# TibiaRise domain language

TibiaRise tracks Tibia characters and helps players coordinate hunts and boss encounters.

## Domains

### Character Progression

- **Character** — a Tibia character identified by its current name, with former names and worlds retained as identity history.
- **Experience Snapshot** — a character's total experience observed for one UTC day.
- **XP Gain** — the signed difference between consecutive Experience Snapshots.
- **Progression Streak** — consecutive, sufficiently close snapshots with a positive XP Gain. A non-positive gain ends the streak; the newest zero-gain snapshot is tolerated until a later observation confirms the break.
- **Best Day** — the Experience Snapshot with the highest positive XP Gain.

### Party Tracking

- **Party** — a player-created group whose members track Hunt Sessions and Drops.
- **Party Membership** — the authorization relationship between a user, one of their Characters, and a Party.
- **Hunt Session** — one recorded hunt with loot, supplies, balance, duration, and optional raw session data.
- **Drop** — an item attributed to a Party, optionally to a Character, valued in gold or Tibia Coins.
- **Party Balance** — the projection of Hunt Sessions and Drops for a selected period.

### TibiaData Integration

- **TibiaData** — the upstream source for live Tibia Character and World information.
- **Upstream Character** — TibiaData's representation before translation into TibiaRise domain data.

### Boss Room

- **Boss Room** — a live encounter plan shared by a host and companions through an invite code.
- **Boss Room State** — the persisted encounter progress.
- **Boss Room Transition** — a validated host action that changes Boss Room State.
- **Boss Room Event** — the projection delivered to connected companions after a transition.

## Module ownership

Domain rules live in deep modules. Framework entry points are adapters: Next.js routes, server actions, Prisma persistence, cron commands, and SSE delivery do not own domain rules.
