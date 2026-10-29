import { progressionDays, snapshotKeyOf } from "@tibiarise/shared";

// ─── Inputs ─────────────────────────────────────────────────────────────────
// Structural mirrors of the serialized `PublicPartyData` payload so this module
// stays usable on both sides of the network boundary.

export interface PublicPartyMemberInput {
  isLeader: boolean;
  character: {
    name: string;
    world: string;
    level: number;
    vocation: string;
    dailyExperience: Array<{
      date: string;
      /** Server-save key; legacy rows without one fall back to `date`. */
      dateKey?: string | null;
      value: string;
      level: number;
    }>;
  };
}

export interface PublicPartySessionInput {
  huntName: string;
  huntDate: string;
  duration: number | null;
  loot: string;
  supplies: string;
  balance: string;
  participants: number | null;
}

export interface PublicPartyDropInput {
  itemName: string;
  itemId: number | null;
  quantity: number;
  value: number;
  source: string | null;
  droppedAt: string;
  currency: "GOLD" | "TIBIA_COIN";
}

// ─── Party kind ─────────────────────────────────────────────────────────────

/** The public page selected by the party leader. */
export type PartyKind = "XP" | "PROFIT";

export function selectedPartyKind(
  publicView: PartyKind | null | undefined,
): PartyKind {
  return publicView ?? "XP";
}

/**
 * Legacy heuristic kept only as a pure utility for historic analysis. Public
 * pages must use the persisted `Party.publicView` choice instead.
 */
export type InferredPartyKind = "XP" | "BOSS";

/**
 * Boss runs are minutes long; experience hunts run for hours. This historic
 * signal remains available for analysis, but it no longer controls the page.
 */
const BOSS_SESSION_MAX_MINUTES = 45;
const BOSS_SESSION_SHARE = 0.6;
const BOSS_MIN_TIMED_SESSIONS = 3;

export function inferPartyKind(
  sessions: PublicPartySessionInput[],
): InferredPartyKind {
  const timed = sessions.filter(
    (session) => session.duration !== null && session.duration > 0,
  );
  if (timed.length < BOSS_MIN_TIMED_SESSIONS) return "XP";

  const short = timed.filter(
    (session) => (session.duration ?? 0) <= BOSS_SESSION_MAX_MINUTES,
  );
  return short.length / timed.length >= BOSS_SESSION_SHARE ? "BOSS" : "XP";
}

// ─── Level maths ────────────────────────────────────────────────────────────

/** Total experience required to reach `level` (Tibia's published formula). */
export function experienceForLevel(level: number): number {
  if (level <= 1) return 0;
  return (50 / 3) * (level ** 3 - 6 * level ** 2 + 17 * level - 12);
}

/** Fraction (0–1) of the way from `level` to `level + 1`. */
export function levelProgress(totalExperience: number, level: number): number {
  const floor = experienceForLevel(level);
  const ceiling = experienceForLevel(level + 1);
  if (!(ceiling > floor)) return 0;
  return clamp01((totalExperience - floor) / (ceiling - floor));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

// ─── Experience ─────────────────────────────────────────────────────────────

export interface DailyXpPoint {
  date: string;
  xp: number;
}

function sortedSnapshots(member: PublicPartyMemberInput) {
  return [...member.character.dailyExperience].sort((left, right) =>
    snapshotKeyOf(left).localeCompare(snapshotKeyOf(right)),
  );
}

/** Party-wide experience per day, oldest first, capped at `days` entries. */
export function partyXpByDay(
  members: PublicPartyMemberInput[],
  days = 30,
): DailyXpPoint[] {
  const byDate = new Map<string, number>();

  for (const member of members) {
    const snapshots = sortedSnapshots(member);
    if (snapshots.length < 2) continue;

    const progression = progressionDays(
      snapshots.map((snapshot) => ({
        value: BigInt(snapshot.value),
        date: snapshot.date,
        dateKey: snapshot.dateKey,
        level: snapshot.level,
      })),
    );

    // Bucket by hunted day: members are captured at different times, so the
    // raw timestamps never line up across members.
    for (const day of progression) {
      if (day.provisional) continue;
      const gain = Math.max(0, day.experience);
      byDate.set(day.day, (byDate.get(day.day) ?? 0) + gain);
    }
  }

  return [...byDate.entries()]
    .map(([date, xp]) => ({ date, xp }))
    .sort((left, right) => Date.parse(left.date) - Date.parse(right.date))
    .slice(-days);
}

export interface MemberXpContribution {
  name: string;
  xp: number;
  share: number;
}

export function memberXpContributions(
  members: PublicPartyMemberInput[],
): MemberXpContribution[] {
  const raw = members.map((member) => {
    const snapshots = sortedSnapshots(member);
    if (snapshots.length < 2) return { name: member.character.name, xp: 0 };

    const gained =
      Number(snapshots[snapshots.length - 1].value) -
      Number(snapshots[0].value);
    return { name: member.character.name, xp: Math.max(0, gained) };
  });

  const total = raw.reduce((sum, member) => sum + member.xp, 0);
  return raw
    .map((member) => ({
      ...member,
      share: total > 0 ? member.xp / total : 0,
    }))
    .sort((left, right) => right.xp - left.xp);
}

export interface MemberLevelProgress {
  name: string;
  world: string;
  vocation: string;
  level: number;
  fromLevel: number;
  levelsGained: number;
  progress: number;
}

export function memberLevelProgression(
  members: PublicPartyMemberInput[],
): MemberLevelProgress[] {
  return members
    .map((member) => {
      const snapshots = sortedSnapshots(member);
      const latest = snapshots[snapshots.length - 1];
      const level = latest?.level ?? member.character.level;
      const fromLevel = snapshots[0]?.level ?? level;

      return {
        name: member.character.name,
        world: member.character.world,
        vocation: member.character.vocation,
        level,
        fromLevel,
        levelsGained: level - fromLevel,
        progress: latest ? levelProgress(Number(latest.value), level) : 0,
      };
    })
    .sort((left, right) => right.level - left.level);
}

// ─── Consistency ────────────────────────────────────────────────────────────

export interface ConsistencySummary {
  days: Array<{ date: string; active: boolean }>;
  activeDays: number;
  trackedDays: number;
  currentStreak: number;
  bestStreak: number;
}

export function huntConsistency(points: DailyXpPoint[]): ConsistencySummary {
  const days = points.map((point) => ({
    date: point.date,
    active: point.xp > 0,
  }));

  let bestStreak = 0;
  let running = 0;
  for (const day of days) {
    running = day.active ? running + 1 : 0;
    bestStreak = Math.max(bestStreak, running);
  }

  let currentStreak = 0;
  for (let index = days.length - 1; index >= 0; index--) {
    if (!days[index].active) break;
    currentStreak++;
  }

  return {
    days,
    activeDays: days.filter((day) => day.active).length,
    trackedDays: days.length,
    currentStreak,
    bestStreak,
  };
}

// ─── Sessions ───────────────────────────────────────────────────────────────

export interface SessionTotals {
  count: number;
  minutes: number;
  balance: number;
}

export function sessionTotals(
  sessions: PublicPartySessionInput[],
): SessionTotals {
  return sessions.reduce<SessionTotals>(
    (totals, session) => ({
      count: totals.count + 1,
      minutes: totals.minutes + (session.duration ?? 0),
      balance: totals.balance + Number(session.balance),
    }),
    { count: 0, minutes: 0, balance: 0 },
  );
}

export interface HuntUsage {
  name: string;
  sessions: number;
  minutes: number;
  balance: number;
  balancePerHour: number;
  share: number;
}

/** Most-used hunting spots, ordered by session count. */
export function huntUsage(
  sessions: PublicPartySessionInput[],
  limit = 5,
): HuntUsage[] {
  const byName = new Map<
    string,
    { sessions: number; minutes: number; balance: number }
  >();

  for (const session of sessions) {
    const entry = byName.get(session.huntName) ?? {
      sessions: 0,
      minutes: 0,
      balance: 0,
    };
    entry.sessions += 1;
    entry.minutes += session.duration ?? 0;
    entry.balance += Number(session.balance);
    byName.set(session.huntName, entry);
  }

  const ranked = [...byName.entries()]
    .map(([name, entry]) => ({
      name,
      ...entry,
      balancePerHour:
        entry.minutes > 0 ? entry.balance / (entry.minutes / 60) : 0,
    }))
    .sort((left, right) => right.sessions - left.sessions)
    .slice(0, limit);

  const most = ranked[0]?.sessions ?? 0;
  return ranked.map((entry) => ({
    ...entry,
    share: most > 0 ? entry.sessions / most : 0,
  }));
}

export interface BossRankEntry {
  name: string;
  kills: number;
  lastKill: string;
  drops: number;
}

export function bossRanking(
  sessions: PublicPartySessionInput[],
  drops: PublicPartyDropInput[],
  limit = 6,
): BossRankEntry[] {
  const dropsBySource = new Map<string, number>();
  for (const drop of drops) {
    if (!drop.source) continue;
    const key = drop.source.trim().toLocaleLowerCase();
    dropsBySource.set(key, (dropsBySource.get(key) ?? 0) + drop.quantity);
  }

  const byName = new Map<string, { kills: number; lastKill: string }>();
  for (const session of sessions) {
    const entry = byName.get(session.huntName) ?? {
      kills: 0,
      lastKill: session.huntDate,
    };
    entry.kills += 1;
    if (Date.parse(session.huntDate) > Date.parse(entry.lastKill)) {
      entry.lastKill = session.huntDate;
    }
    byName.set(session.huntName, entry);
  }

  return [...byName.entries()]
    .map(([name, entry]) => ({
      name,
      ...entry,
      drops: dropsBySource.get(name.trim().toLocaleLowerCase()) ?? 0,
    }))
    .sort((left, right) => right.kills - left.kills)
    .slice(0, limit);
}

// ─── Drops ──────────────────────────────────────────────────────────────────

export interface DropSummary {
  itemName: string;
  itemId: number | null;
  count: number;
  droppedAt: string;
  source: string | null;
}

export function uniqueDrops(drops: PublicPartyDropInput[]): DropSummary[] {
  const byName = new Map<string, DropSummary>();

  for (const drop of drops) {
    const existing = byName.get(drop.itemName);
    if (!existing) {
      byName.set(drop.itemName, {
        itemName: drop.itemName,
        itemId: drop.itemId,
        count: drop.quantity,
        droppedAt: drop.droppedAt,
        source: drop.source,
      });
      continue;
    }

    existing.count += drop.quantity;
    if (Date.parse(drop.droppedAt) > Date.parse(existing.droppedAt)) {
      existing.droppedAt = drop.droppedAt;
      existing.source = drop.source;
      existing.itemId = drop.itemId ?? existing.itemId;
    }
  }

  return [...byName.values()].sort(
    (left, right) => Date.parse(right.droppedAt) - Date.parse(left.droppedAt),
  );
}

export function mostRepeatedDrop(
  drops: PublicPartyDropInput[],
): DropSummary | null {
  const ranked = [...uniqueDrops(drops)].sort(
    (left, right) => right.count - left.count,
  );
  return ranked[0] ?? null;
}

// ─── Timeline ───────────────────────────────────────────────────────────────

export type BossTimelineEvent =
  | { type: "drop"; date: string; itemName: string; source: string | null }
  | { type: "milestone"; date: string; kills: number };

const KILL_MILESTONE_STEP = 50;

/**
 * Drops interleaved with round kill-count milestones, newest first — the
 * "what actually happened" column of the boss party page.
 */
export function bossTimeline(
  sessions: PublicPartySessionInput[],
  drops: PublicPartyDropInput[],
  limit = 8,
): BossTimelineEvent[] {
  const events: BossTimelineEvent[] = drops.map((drop) => ({
    type: "drop" as const,
    date: drop.droppedAt,
    itemName: drop.itemName,
    source: drop.source,
  }));

  const oldestFirst = [...sessions].sort(
    (left, right) => Date.parse(left.huntDate) - Date.parse(right.huntDate),
  );
  let lastMilestone = 0;
  oldestFirst.forEach((session, index) => {
    const kills = index + 1;
    const milestone =
      Math.floor(kills / KILL_MILESTONE_STEP) * KILL_MILESTONE_STEP;
    if (milestone > lastMilestone) {
      lastMilestone = milestone;
      events.push({
        type: "milestone",
        date: session.huntDate,
        kills: milestone,
      });
    }
  });

  return events
    .sort((left, right) => Date.parse(right.date) - Date.parse(left.date))
    .slice(0, limit);
}
