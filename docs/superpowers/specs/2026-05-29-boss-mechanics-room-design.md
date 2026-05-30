# Design Spec: Live Boss Mechanics Room & Synchronized Audio Companion

**Date:** 2026-05-29  
**Status:** Approved by User  
**Scope:** `packages/database`, `apps/web`

---

## 🎯 Goal Description

Tibia high-level bosses (e.g., Soul War, Rotten Blood, Goshinar, Library) require extreme coordination and precise execution of mechanics at fixed intervals (e.g., pulling a boss to the center every 5 minutes, stepping on tiles, calling out custom vocations). 

This design introduces a **Live Boss Mechanics Room & Synchronized Audio Companion** inside TibiaRise. It is a real-time synchronized companion utility where:
1. A player creates a public room (acting as the Leader) and chooses a pre-configured boss template (e.g., Bakragore, Goshinar) or designs custom mechanics.
2. The leader shares a unique short room link (e.g., `/tools/boss-companion/RISE-BOSSFIGHT`).
3. Other party members join the room without requiring user accounts or logins.
4. When the leader clicks "Start Boss Fight", all browsers sync instantly via **Server-Sent Events (SSE)**.
5. Synced timers run in the browser, and the native browser Text-to-Speech (TTS) engine (`window.speechSynthesis`) reads out mechanics alerts (e.g., *"Step on tiles in 5 seconds!"*) in perfect lockstep across everyone's computers.

---

## ⚡ User Review Required

> [!IMPORTANT]
> **Browser Auto-Play Restrictions**
> Modern web browsers prohibit audio/speech synthesis from playing automatically without an initial user interaction. 
> To resolve this, when a player joins a room, we will display a prominent, beautiful glowing capsule banner: **"Enable Audio Alerts"** (Desbloquear alertas por voz). Clicking this once triggers a brief silent speech utterance to authorize and unlock the audio context immediately.

> [!NOTE]
> **Server-Sent Events in Edge/Serverless**
> In Vercel serverless deployments, SSE connections can be ephemeral or split across different server nodes. 
> - For **development/local runs**, we will maintain a simple in-memory clients array to broadcast events.
> - For **production scale**, we specify standard integration with **Upstash Redis Pub/Sub** (using a lightweight redis connection) to broadcast actions instantly to all active serverless SSE instances.

---

## 📂 Proposed Changes

### 1. Database Layer (`packages/database`)

#### [MODIFY] [schema.prisma](file:///C:/Users/Guih/www/tibiarise/packages/database/prisma/schema.prisma)

We will add a new model for managing the temporary rooms and their specific mechanic items.

```prisma
model BossRoom {
  id           String         @id @default(uuid())
  inviteCode   String         @unique // e.g. "RISE-BOSSFIGHT"
  bossId       String?        // Predefined boss reference if selected
  bossName     String         // e.g., "Bakragore" or "Custom"
  status       RoomStatus     @default(IDLE)
  hostToken    String         // Cookie/LocalStorage identifier to authorize leader actions
  startedAt    DateTime?      // When the fight started
  pausedAt     DateTime?      // When the fight paused
  elapsedMs    Int            @default(0) // Accumulated time from previous starts
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt
  mechanics    BossMechanic[]
}

model BossMechanic {
  id              String   @id @default(uuid())
  roomId          String
  name            String   // e.g., "Move boss to middle"
  intervalSeconds Int      // Timer cycle in seconds
  voiceAlert      String   // Text to speak: "Move the boss now!"
  preAlertSeconds Int      @default(5) // Speak X seconds before it triggers
  createdAt         DateTime @default(now())
  room              BossRoom @relation(fields: [roomId], references: [id], onDelete: Cascade)

  @@index([roomId])
}

enum RoomStatus {
  IDLE
  RUNNING
  PAUSED
}
```

---

### 2. Static Predefined Templates (`apps/web`)

#### [NEW] [boss-templates.ts](file:///C:/Users/Guih/www/tibiarise/apps/web/src/data/boss-templates.ts)

A clean, static catalog of high-level popular bosses and their default mechanics to avoid database reads.

```typescript
export interface PredefinedMechanic {
  name: string;
  intervalSeconds: number;
  voiceAlert: string;
  preAlertSeconds: number;
}

export interface PredefinedBoss {
  id: string;
  name: string;
  description: string;
  mechanics: PredefinedMechanic[];
}

export const PREDEFINED_BOSSES: PredefinedBoss[] = [
  {
    id: "bakragore",
    name: "Bakragore",
    description: "Rotten Blood final boss. Step on tiles and coordinate phases.",
    mechanics: [
      {
        name: "Stepping Tiles",
        intervalSeconds: 60,
        voiceAlert: "Stepping tiles in 5 seconds! Get ready.",
        preAlertSeconds: 5,
      },
      {
        name: "Soul Feast Mec",
        intervalSeconds: 150,
        voiceAlert: "Soul Feast mechanic incoming!",
        preAlertSeconds: 10,
      }
    ]
  },
  {
    id: "goshinar",
    name: "Goshinar",
    description: "Soul War final boss. Control souls and trap waves.",
    mechanics: [
      {
        name: "Move Boss to Middle",
        intervalSeconds: 300,
        voiceAlert: "Move the boss to the middle now!",
        preAlertSeconds: 5,
      }
    ]
  }
];
```

---

### 3. API Endpoints (`apps/web`)

#### [NEW] [api/rooms/route.ts](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/api/rooms/route.ts)
Creates the boss room in Postgres, generates a unique host token and an invite code (using a simple random string/slug generator or cuid), and returns it.

#### [NEW] [api/rooms/[inviteCode]/events/route.ts](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/api/rooms/inviteCode/events/route.ts)
Establishes the SSE connection. Keeps standard `Content-Type: text/event-stream` connection alive.

#### [NEW] [api/rooms/[inviteCode]/action/route.ts](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/api/rooms/inviteCode/action/route.ts)
Validates the `hostToken` in request headers. Updates room state (`status`, `startedAt`, `pausedAt`, `elapsedMs`) in Postgres and broadcasts a synchronization payload to SSE connections.

---

### 4. UI Pages and Client Logic (`apps/web`)

#### [NEW] [tools/boss-companion/page.tsx](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/[locale]/\(public\)/tools/boss-companion/page.tsx)
The landing interface featuring a bento grid structure:
- **Card A:** Predefined Boss Selector (Select from static catalog).
- **Card B:** Custom Boss Maker (Create a temporary room by entering custom name/mechanics).
- **Card C:** Active join panel (Input box to enter a shared code).

#### [NEW] [tools/boss-companion/[inviteCode]/page.tsx](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/[locale]/\(public\)/tools/boss-companion/inviteCode/page.tsx)
The live multiplayer battle room!
- **State Check:** Loads local storage. If `localStorage.getItem("rise-host-" + inviteCode)` matches `room.hostToken`, enable the control deck (Start, Pause, Reset, Add Custom Mechanic). Otherwise, render spectator elements.
- **SSE Engine Component:** A React client component connecting to the event route, maintaining high-precision elapsed clocks.
- **Speech Controller:** Employs browser `window.speechSynthesis` with speed and volume preferences in a per-user settings slide-over.

---

## 🧪 Verification Plan

### Automated Verification
1. Run `pnpm db:generate` and `pnpm db:push` (or `prisma db push`) to verify schema compilation and update local DB structures.
2. Execute `npm run build` in web package to verify Next.js static and dynamic routing typing remains perfectly consistent.

### Manual Verification
1. Open the browser at `/tools/boss-companion` and select "Goshinar".
2. Create room, verify `hostToken` is saved in `localStorage`.
3. In a second browser tab (or incognito window), open the invite code URL. Confirm the view is a spectator (controls hidden, showing "Connected to Leader").
4. Click "Unlock Audio Alerts" on both tabs.
5. In the Leader tab, click "Start Boss Fight".
6. Verify countdown dial is decrementing in perfect sync on both tabs.
7. Verify both tabs trigger speech synthesis audio alerts at the precise configured pre-alert mark.
8. Click "Pause" on the leader screen; check both screens pause countdowns accurately.
