<div align="center">

<a href="https://tibiarise.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/lockup-paper.png">
    <img src="apps/web/public/brand/lockup-ink.png" alt="tibiarise" height="64">
  </picture>
</a>

**Track your Tibia characters. Plan your hunts. Rise.**

[tibiarise.app](https://tibiarise.app) · [Companion](#companion) · [Getting started](#getting-started) · [License](#license)

</div>

<br>

<p align="center">
  <img src="apps/web/public/companion/companion-en.jpg" alt="Every level, boss and achievement lands on your profile and on stream." width="860">
</p>

## What is tibiarise?

tibiarise is a free, open source fansite for [Tibia](https://www.tibia.com) players. It follows your characters day after day, helps your party coordinate, and turns what happens in the game into a timeline you can share.

- **Character tracking.** Daily experience, level history, streaks and world rankings for every character you verify.
- **Achievements and bestiary.** See where you stand against comparable characters.
- **Party hunts.** Paste a Party Hunt Analyser session, split the loot and keep the history.
- **Profit tracking.** Log what each hunt earns and see it per character.
- **Boss mechanics room.** A shared room to walk a party through a boss fight.
- **Tools.** Experience simulator, charm finder, loot split, character comparison and a boss companion.
- **Retrospectibia and Rise cards.** A story-style recap of your progress and a card you can share.
- **Stream overlays.** Level ups, achievements and boss kills show up on your OBS scene within seconds.
- **Riselings.** A small pet that hatches, grows and reacts to your progress.
- **Three languages.** English, Portuguese and Spanish.

## Companion

The **tibiarise Companion** is a small Windows tray app that sends what happens in your game to your profile. Download it from **My account › Companion** on [tibiarise.app](https://tibiarise.app).

- Reads the screenshots the Tibia client saves on its own (level ups, skill ups, achievements, bestiary, bosses, deaths, treasures).
- Offers to save a Party Hunt Analyser session when you copy it.
- Draws live alerts on your stream overlay.
- Mirrors, timers and a Snap hotkey, drawn over the game.

It never opens, reads or changes the Tibia process. It looks at the screenshots folder, at text you copy, and at the title and size of the Tibia window, as the taskbar does. The full list of what it does and does not do is in [`apps/companion/README.md`](apps/companion/README.md), and the code is here for anyone to read.

**Code signing policy.** Releases are meant to be signed with a free certificate from the [SignPath Foundation](https://signpath.org), using [SignPath.io](https://about.signpath.io). Who signs, what is signed and the privacy rules are on the [code signing policy](https://tibiarise.app/code-signing) page.

## Repository

A [Turborepo](https://turbo.build/) monorepo with NPM workspaces. Node 24 is required.

```
tibiarise/
├── apps/
│   ├── web/          # Next.js 15 frontend
│   ├── cron/         # Scheduled jobs (experience seed, cleanup, renames)
│   ├── live/         # Always-on Party Live service
│   └── companion/    # Windows tray app (Tauri v2: Rust + React)
├── packages/
│   ├── database/     # Prisma client (PostgreSQL)
│   ├── shared/       # Shared models and utilities
│   └── ui/           # Design system, built on Radix UI and Tailwind CSS
└── docs/             # Architecture notes, ADRs and testing guide
```

### Stack

Next.js 15 (App Router) · React · TypeScript · Tailwind CSS v4 · next-intl · Auth.js · TanStack Query · Prisma · PostgreSQL · Tauri v2 · Rust · Turborepo · Biome

## Getting started

```bash
# Install dependencies (always from the repository root)
npm install

# Generate the Prisma client
npm run db:generate

# Run every app in development
npm run dev

# Or just one
npm run dev:web
npm run dev:cron
npm run dev:live
```

Copy `.env.example` to `.env` (and the ones in `apps/web` and `apps/cron`) and fill in the values for your setup.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs every app in development |
| `npm run build` | Builds every app |
| `npm test` | Runs the fast tests |
| `npm run test:integration` | Runs the PostgreSQL integration tests |
| `npm run test:ci` | Runs the full test gate |
| `npm run lint` | Checks lint and formatting with Biome |
| `npm run lint:fix` | Fixes lint, import order and formatting |
| `npm run db:generate` | Generates the Prisma client |
| `npm run db:migrate` | Runs the database migrations |
| `npm run db:push` | Pushes the schema to the database (development only) |
| `npm run docker:up` | Starts the web app and PostgreSQL locally |
| `npm run docker:down` | Stops the local Docker environment |
| `npm run docker:reset` | Stops it and wipes the local database |
| `npm run ui:storybook` | Opens the design system in Storybook |

## Design

The visual identity is calm and precise: neutral paper and ink surfaces, an indigo brand, Allo as the only typeface, and a mark of three squares with one stepped up. See [`DESIGN.md`](DESIGN.md) for tokens and rules.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/mark-paper.png">
    <img src="apps/web/public/brand/mark-ink.png" alt="The tibiarise mark: three squares, one stepped up in indigo" width="72">
  </picture>
</p>

## Testing

[`docs/TESTING.md`](docs/TESTING.md) covers the test architecture, the commands, the PostgreSQL integration setup and how to add new tests.

## Contributing

Issues and pull requests are welcome. Before you open one:

1. Run `npm run lint` and `npm test`.
2. Keep changes focused, with a short note on what changed and why.
3. If your change makes requests on its own (polling, heartbeats, crons), state the request volume in the PR, as the [template](.github/pull_request_template.md) asks.

## License

tibiarise is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a service, you must publish your changes under the same license.

tibiarise is a fan project. It is not affiliated with or endorsed by CipSoft GmbH. Tibia is a registered trademark of CipSoft GmbH.
