# TibiaRise Product

TibiaRise is a web application that tracks Tibia characters and helps players coordinate hunts and boss encounters.

## Core Features

### Character Tracking
- Verify a Tibia character by name (bound to your Google account)
- Daily XP snapshots with gain calculation
- Progression streak, best day, level history
- Experience table with per-day breakdown

### Party Tracking
- Create a party and invite members
- Record hunt sessions (loot, supplies, balance, duration)
- Track drops (gold, Tibia Coins) with optional character attribution
- Party balance projection for selected periods
- Public/private party pages with slug-based sharing

### Tools
- **Charm Finder**: Optimal charm assignment based on hunt log analysis
- **Loot Split**: Split hunt loot fairly across party members
- **Compare Characters**: Side-by-side XP comparison with overlap detection
- **Experience Simulator**: Project future XP/level based on daily gain
- **Boss Companion**: Live boss encounter planning with invite codes

### World Rankings
- XP rankings by world with daily/weekly/monthly views

## Architecture

- Next.js 15 App Router with Turborepo monorepo
- PostgreSQL via Prisma ORM
- Google OAuth (next-auth v5)
- React Query for data fetching
- Tailwind CSS v4 with custom design system
- i18n: English, Portuguese, Spanish

## Data Sources

- TibiaData API v4 (live character/world data)
- User-verified character snapshots (daily cron)

## Key Metrics

- Weekly Core Progress Loops (verify→revisit, loot→copy, charm→analyze, party→hunt)
- Activation rate (login→verify→first_value)
- Tool usage (charm analyze, loot parse, compare, party create)
