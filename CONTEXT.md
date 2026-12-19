# tibiarise domain language

tibiarise tracks Tibia characters and helps players coordinate hunts and boss encounters.

## Domains

### Character Progression

- **Character** — a Tibia character identified by its current name, with former names and worlds retained as identity history.
- **Server-Save Cycle** — the period between two server saves (10:00 Europe/Berlin). Tibia's day.
- **Experience Snapshot** — a character's total experience last observed in one Server-Save Cycle. Keyed by the date of the server save that closes the cycle; the **Hunted Day** shown to players is the day before. While the cycle is open the snapshot is **provisional** and newer highscore observations replace it.
- **Observation Time** — when tibia.com produced the highscore data (TibiaData fetch time minus `highscore_age`). It decides the cycle, not the time the cron ran. Highscores refresh hourly and a character's value only changes after it logs out, so the **Final Refresh** (the first one after server save, which logged everyone out) belongs to the cycle that server save closed.
- **XP Gain** — the signed difference between consecutive Experience Snapshots. **Span** counts the cycles it covers; above one means snapshots were missing.
- **Progression Streak** — consecutive cycles with a positive XP Gain, tolerating one missing cycle. Stored per snapshot and derived from the previous cycle's snapshot, so re-running the cron never changes it. A non-positive gain is tolerated while its cycle is open and ends the streak once the cycle closes.
- **Best Day** — the Experience Snapshot with the highest positive XP Gain over a single cycle.

### Party Tracking

- **Party** — a player-created group whose members track Hunt Sessions and Drops.
- **Party Membership** — the authorization relationship between a user, one of their Characters, and a Party.
- **Hunt Session** — one recorded hunt with loot, supplies, balance, duration, and optional raw session data.
- **Drop** — an item attributed to a Party, optionally to a Character, valued in gold or Tibia Coins.
- **Party Balance** — the projection of Hunt Sessions and Drops for a selected period.

### TibiaData Integration

- **TibiaData** — the upstream source for live Tibia Character and World information.
- **Upstream Character** — TibiaData's representation before translation into tibiarise domain data.

### Boss Room

- **Boss Room** — a live encounter plan shared by a host and companions through an invite code.
- **Boss Room State** — the persisted encounter progress.
- **Boss Room Transition** — a validated host action that changes Boss Room State.
- **Boss Room Event** — the projection delivered to connected companions after a transition.

## Module ownership

Domain rules live in deep modules. Framework entry points are adapters: Next.js routes, server actions, Prisma persistence, cron commands, and SSE delivery do not own domain rules.
