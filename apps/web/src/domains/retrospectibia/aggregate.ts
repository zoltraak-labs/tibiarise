import {
  isProvisionalSnapshot,
  playedDay,
  snapshotKeyOf,
} from "@tibiarise/shared";
import { inRetrospective, instantDay } from "./range";

const GOLD_HUNTER_BADGE = "cacador_de_ouro";

export interface RetrospectiveCharacter {
  name: string;
  world: string;
  vocation: string;
  level: number;
}

export interface ExperienceSnapshotInput {
  dateKey: string | null;
  date: string;
  xpGained: bigint | number;
  spanDays: number;
  level: number;
  streak: number | null;
}

export interface TimelineEventInput {
  type: string;
  name: string | null;
  occurredAt: string;
}

export interface HuntInput {
  huntName: string;
  huntDate: string;
  durationMinutes: number | null;
  partyName: string;
  isPublic: boolean;
}

export interface ProfitInput {
  huntName: string;
  huntDate: string;
  netProfit: number;
  durationMinutes: number;
  source: "solo" | "party" | "drop";
  xpGained: number | null;
}

export interface BadgeInput {
  badgeId: string;
  tier: string;
  unlockedAt: string | null;
}

export interface RetrospectiveInput {
  character: {
    name: string;
    world: string;
    vocation: string | null;
    level: number;
  };
  /**
   * When false, profit rows and the Gold Hunter badge are ignored even if
   * the caller passed them.
   */
  includeProfit: boolean;
  snapshots: ExperienceSnapshotInput[];
  events: TimelineEventInput[];
  hunts: HuntInput[];
  profit: ProfitInput[];
  badges: BadgeInput[];
  now?: Date;
}

export type StoryCard =
  | {
      id: "intro";
      name: string;
      vocation: string;
      world: string;
      level: number;
    }
  | { id: "xp"; total: number; saves: number; includesGaps: boolean }
  | { id: "best-day"; xp: number; day: string }
  | {
      id: "levels";
      gained: number;
      from: number;
      to: number;
      /** True when the start level is a snapshot from before 1 January. */
      anchoredBefore: boolean;
    }
  | { id: "active-days"; count: number; gapped: boolean }
  | { id: "streak"; days: number }
  | {
      id: "bosses";
      count: number;
      topName: string | null;
      topCount: number;
    }
  | { id: "achievement-events"; count: number; names: string[] }
  | { id: "bestiary"; unlocked: number; completed: number }
  | { id: "skills"; count: number }
  | { id: "treasures"; count: number }
  | { id: "level-ups"; count: number }
  | { id: "deaths"; pve: number; pvp: number }
  | {
      id: "hunts";
      count: number;
      minutes: number;
      favorite: string | null;
      favoriteCount: number;
      publicCount: number;
      privateCount: number;
    }
  | {
      id: "profit";
      net: number;
      hunts: number;
      minutes: number;
      xp: number | null;
      best: { name: string; net: number; day: string } | null;
    }
  | { id: "badges"; count: number; items: { badgeId: string; tier: string }[] }
  | { id: "summary"; highlights: SummaryHighlight[] };

export type SummaryHighlight =
  | { id: "xp"; total: number }
  | { id: "levels"; gained: number }
  | { id: "active-days"; count: number }
  | { id: "streak"; days: number }
  | { id: "bosses"; count: number }
  | { id: "hunts"; count: number }
  | { id: "profit"; net: number }
  | { id: "badges"; count: number };

export interface BuiltRetrospective {
  character: RetrospectiveCharacter;
  cards: StoryCard[];
}

function asNumber(value: bigint | number | null | undefined): number {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return 0;
}

function playedDayOf(snapshot: ExperienceSnapshotInput): string {
  try {
    return playedDay(snapshotKeyOf(snapshot));
  } catch {
    return "";
  }
}

interface RankedName {
  name: string;
  count: number;
  day: string;
}

/** Most frequent trimmed name. Ties go to the latest day, then A–Z. */
function favoriteName(
  items: { name: string; day: string }[],
): { name: string; count: number } | null {
  const groups = new Map<string, RankedName>();
  for (const item of items) {
    const trimmed = item.name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { name: trimmed, count: 1, day: item.day });
      continue;
    }
    existing.count += 1;
    if (item.day >= existing.day) existing.day = item.day;
  }

  let best: RankedName | null = null;
  for (const group of groups.values()) {
    if (
      !best ||
      group.count > best.count ||
      (group.count === best.count && group.day > best.day) ||
      (group.count === best.count &&
        group.day === best.day &&
        group.name.localeCompare(best.name) < 0)
    ) {
      best = group;
    }
  }
  return best ? { name: best.name, count: best.count } : null;
}

function highlightsOf(cards: StoryCard[]): SummaryHighlight[] {
  const highlights: SummaryHighlight[] = [];
  for (const card of cards) {
    switch (card.id) {
      case "xp":
        highlights.push({ id: "xp", total: card.total });
        break;
      case "levels":
        highlights.push({ id: "levels", gained: card.gained });
        break;
      case "active-days":
        highlights.push({ id: "active-days", count: card.count });
        break;
      case "streak":
        highlights.push({ id: "streak", days: card.days });
        break;
      case "bosses":
        highlights.push({ id: "bosses", count: card.count });
        break;
      case "hunts":
        highlights.push({ id: "hunts", count: card.count });
        break;
      case "profit":
        highlights.push({ id: "profit", net: card.net });
        break;
      case "badges":
        highlights.push({ id: "badges", count: card.count });
        break;
      default:
        break;
    }
  }
  return highlights;
}

/**
 * Turns the rows the loader already filtered by authorization into story
 * cards. Returns no cards when nothing in the window is worth a card, so
 * the page can show an empty state instead of a name-only story.
 */
export function buildRetrospective(
  input: RetrospectiveInput,
): BuiltRetrospective {
  const now = input.now ?? new Date();
  const character: RetrospectiveCharacter = {
    name: input.character.name,
    world: input.character.world,
    vocation: input.character.vocation?.trim() ?? "",
    level: input.character.level,
  };

  const dated = input.snapshots
    .map((snapshot) => ({ snapshot, day: playedDayOf(snapshot) }))
    .filter((row) => row.day)
    .sort((left, right) => left.day.localeCompare(right.day));

  const inWindow = dated.filter(
    (row) =>
      inRetrospective(row.day) &&
      !isProvisionalSnapshot(snapshotKeyOf(row.snapshot), now),
  );

  const cards: StoryCard[] = [];

  if (inWindow.length > 0) {
    const total = inWindow.reduce(
      (sum, row) => sum + asNumber(row.snapshot.xpGained),
      0,
    );
    const includesGaps = inWindow.some((row) => row.snapshot.spanDays > 1);
    cards.push({
      id: "xp",
      total,
      saves: inWindow.length,
      includesGaps,
    });

    const singleDays = inWindow.filter(
      (row) =>
        row.snapshot.spanDays === 1 && asNumber(row.snapshot.xpGained) > 0,
    );
    const best = singleDays.reduce<(typeof singleDays)[number] | null>(
      (winner, row) => {
        if (!winner) return row;
        const gain = asNumber(row.snapshot.xpGained);
        const bestGain = asNumber(winner.snapshot.xpGained);
        if (gain > bestGain) return row;
        if (gain === bestGain && row.day < winner.day) return row;
        return winner;
      },
      null,
    );
    if (best) {
      cards.push({
        id: "best-day",
        xp: asNumber(best.snapshot.xpGained),
        day: best.day,
      });
    }

    const baseline = [...dated]
      .reverse()
      .find(
        (row) =>
          row.day < inWindow[0].day &&
          !isProvisionalSnapshot(snapshotKeyOf(row.snapshot), now),
      );
    const start = baseline ?? inWindow[0];
    const end = inWindow[inWindow.length - 1];
    const gained = end.snapshot.level - start.snapshot.level;
    if (gained > 0 && (baseline || inWindow.length > 1)) {
      cards.push({
        id: "levels",
        gained,
        from: start.snapshot.level,
        to: end.snapshot.level,
        anchoredBefore: Boolean(baseline),
      });
    }

    const gains = inWindow.filter((row) => asNumber(row.snapshot.xpGained) > 0);
    if (gains.length > 0) {
      cards.push({
        id: "active-days",
        count: gains.length,
        gapped: gains.some((row) => row.snapshot.spanDays > 1),
      });
    }

    const streaks = inWindow
      .map((row) => row.snapshot.streak)
      .filter((streak): streak is number => typeof streak === "number");
    const bestStreak = streaks.reduce(
      (max, streak) => Math.max(max, streak),
      0,
    );
    if (bestStreak >= 2) cards.push({ id: "streak", days: bestStreak });
  }

  const events = input.events.filter((event) =>
    inRetrospective(instantDay(event.occurredAt)),
  );
  const ofType = (type: string) =>
    events.filter((event) => event.type === type);

  const bosses = ofType("BOSS_DEFEATED");
  if (bosses.length > 0) {
    const top = favoriteName(
      bosses.map((event) => ({
        name: event.name ?? "",
        day: instantDay(event.occurredAt),
      })),
    );
    cards.push({
      id: "bosses",
      count: bosses.length,
      topName: top?.name ?? null,
      topCount: top?.count ?? 0,
    });
  }

  const achievements = ofType("ACHIEVEMENT");
  if (achievements.length > 0) {
    const names: string[] = [];
    for (const event of achievements) {
      const name = event.name?.trim();
      if (name && !names.includes(name)) names.push(name);
    }
    cards.push({
      id: "achievement-events",
      count: achievements.length,
      names: names.slice(0, 3),
    });
  }

  const unlocked = ofType("BESTIARY_UNLOCKED").length;
  const completed = ofType("BESTIARY_COMPLETED").length;
  if (unlocked + completed > 0) {
    cards.push({ id: "bestiary", unlocked, completed });
  }

  const skills = ofType("SKILL_UP").length;
  if (skills > 0) cards.push({ id: "skills", count: skills });

  const treasures = ofType("TREASURE_FOUND").length;
  if (treasures > 0) cards.push({ id: "treasures", count: treasures });

  const levelUps = ofType("LEVEL_UP").length;
  if (levelUps > 0) cards.push({ id: "level-ups", count: levelUps });

  const pve = ofType("DEATH_PVE").length;
  const pvp = ofType("DEATH_PVP").length;
  if (pve + pvp > 0) cards.push({ id: "deaths", pve, pvp });

  const hunts = input.hunts.filter((hunt) =>
    inRetrospective(instantDay(hunt.huntDate)),
  );
  if (hunts.length > 0) {
    const favorite = favoriteName(
      hunts.map((hunt) => ({
        name: hunt.huntName,
        day: instantDay(hunt.huntDate),
      })),
    );
    cards.push({
      id: "hunts",
      count: hunts.length,
      minutes: hunts.reduce(
        (sum, hunt) => sum + Math.max(0, hunt.durationMinutes ?? 0),
        0,
      ),
      favorite: favorite?.name ?? null,
      favoriteCount: favorite?.count ?? 0,
      publicCount: hunts.filter((hunt) => hunt.isPublic).length,
      privateCount: hunts.filter((hunt) => !hunt.isPublic).length,
    });
  }

  if (input.includeProfit) {
    const profit = input.profit.filter((entry) =>
      inRetrospective(instantDay(entry.huntDate)),
    );
    if (profit.length > 0) {
      const sessions = profit.filter((entry) => entry.source !== "drop");
      const withName = sessions.filter((entry) => entry.huntName.trim());
      const best = withName.reduce<ProfitInput | null>((winner, entry) => {
        if (!winner || entry.netProfit > winner.netProfit) return entry;
        return winner;
      }, null);
      const xpValues = profit
        .map((entry) => entry.xpGained)
        .filter((xp): xp is number => xp !== null);
      cards.push({
        id: "profit",
        net: profit.reduce((sum, entry) => sum + entry.netProfit, 0),
        hunts: sessions.length,
        minutes: profit.reduce(
          (sum, entry) => sum + Math.max(0, entry.durationMinutes),
          0,
        ),
        xp: xpValues.length ? xpValues.reduce((sum, xp) => sum + xp, 0) : null,
        best: best
          ? {
              name: best.huntName.trim(),
              net: best.netProfit,
              day: instantDay(best.huntDate),
            }
          : null,
      });
    }
  }

  const badges = input.badges.filter((badge) => {
    if (!input.includeProfit && badge.badgeId === GOLD_HUNTER_BADGE) {
      return false;
    }
    return (
      badge.unlockedAt !== null && inRetrospective(instantDay(badge.unlockedAt))
    );
  });
  if (badges.length > 0) {
    cards.push({
      id: "badges",
      count: badges.length,
      items: badges.slice(0, 3).map((badge) => ({
        badgeId: badge.badgeId,
        tier: badge.tier,
      })),
    });
  }

  if (cards.length === 0) return { character, cards };

  const highlights = highlightsOf(cards);
  return {
    character,
    cards: [
      {
        id: "intro",
        name: character.name,
        vocation: character.vocation,
        world: character.world,
        level: character.level,
      },
      ...cards,
      { id: "summary", highlights },
    ],
  };
}
