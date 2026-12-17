import {
  addDays,
  BADGE_ORDER,
  type BadgeId,
  type BadgeTier,
  closedSnapshotDateKey,
  daysBetween,
  isProvisionalSnapshot,
  playedDay,
  snapshotKeyOf,
  tierRank,
  type VocationFamily,
} from "@tibiarise/shared";
import { experienceForLevel } from "@/domains/public-party";
import {
  type Persona,
  type PersonaInput,
  pickPersona,
  weekendShareOf,
} from "./persona";
import {
  inRetrospective,
  instantDay,
  RETROSPECTIBIA_FROM,
  RETROSPECTIBIA_TO,
} from "./range";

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
  source: "solo" | "party";
  isPublic: boolean;
}

/** Place by XP gained in the year among the characters TibiaRise tracks. */
export interface RankPlace {
  place: number;
  total: number;
}

export interface RankInput {
  world: RankPlace;
  vocation: (RankPlace & { family: VocationFamily }) | null;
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
  rank?: RankInput | null;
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
  /** Only when the records start after 1 January. */
  | { id: "tracking"; since: string }
  | {
      id: "xp";
      total: number;
      /** Level a fresh character would reach with this XP. */
      equivalentLevel: number;
      saves: number;
      includesGaps: boolean;
    }
  | {
      id: "months";
      /** XP per month, January first. Null before the first record or after the last. */
      months: (number | null)[];
      /** Index of the best month. */
      best: number;
      xp: number;
    }
  | {
      id: "best-day";
      xp: number;
      day: string;
      /** How many average active days fit in it. Null when there is no base. */
      times: number | null;
    }
  | {
      id: "levels";
      gained: number;
      from: number;
      to: number;
      /** True when the start level is a snapshot from before 1 January. */
      anchoredBefore: boolean;
    }
  | { id: "rank"; world: RankPlace; vocation: RankInput["vocation"] }
  | {
      id: "active-days";
      count: number;
      gapped: boolean;
      /** Favourite weekday, 0 = Sunday. Null when the sample is too small. */
      weekday: number | null;
      /**
       * One character per day of the window: "." without a record, "0"
       * without a gain, then "1" to "4" by how big the gain was.
       */
      heat: string;
    }
  | {
      id: "streak";
      days: number;
      end: string;
      ongoing: boolean;
      startedBefore: boolean;
    }
  | {
      id: "bosses";
      count: number;
      topName: string | null;
      topCount: number;
    }
  | { id: "achievement-events"; count: number; names: string[] }
  /** The small finds the companion read, together so none is a thin card. */
  | {
      id: "finds";
      bestiaryCompleted: number;
      bestiaryUnlocked: number;
      skills: number;
      treasures: number;
    }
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
      soloCount: number;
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
  | ({ id: "persona" } & Persona)
  | {
      id: "summary";
      highlights: SummaryHighlight[];
      persona: Persona["type"] | null;
    };

export type SummaryHighlight =
  | { id: "xp"; total: number }
  | { id: "levels"; gained: number }
  | { id: "rank"; place: number }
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

/** Highest level whose total experience fits in `xp`. */
export function levelForExperience(xp: number): number {
  let low = 1;
  let high = 10_000;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (experienceForLevel(middle) <= xp) low = middle;
    else high = middle - 1;
  }
  return low;
}

const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

/** Weekday with the most active days, when it is clear and well sampled. */
function favoriteWeekday(days: string[]): number | null {
  if (days.length < 14) return null;
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const day of days) counts[weekdayOf(day)] += 1;
  const top = Math.max(...counts);
  return counts.filter((count) => count === top).length === 1
    ? counts.indexOf(top)
    : null;
}

/** The year as a heat string; see the `active-days` card. */
function heatOf(rows: { day: string; gain: number }[]): string {
  const cells = Array<string>(
    daysBetween(RETROSPECTIBIA_FROM, RETROSPECTIBIA_TO) + 1,
  ).fill(".");
  const gains = rows
    .map((row) => row.gain)
    .filter((gain) => gain > 0)
    .sort((left, right) => left - right);
  for (const row of rows) {
    const below = gains.filter((gain) => gain < row.gain).length;
    cells[daysBetween(RETROSPECTIBIA_FROM, row.day)] =
      row.gain > 0
        ? String(1 + Math.min(3, Math.floor((below / gains.length) * 4)))
        : "0";
  }
  return cells.join("");
}

/** A place is worth a card in the top 100 or in the better half. */
function worthShowing(rank: RankPlace): boolean {
  return (
    rank.total >= 10 && (rank.place <= 100 || rank.place / rank.total <= 0.5)
  );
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

/** Highest tier first, then the order badges have everywhere else. */
function byBestBadge(left: BadgeInput, right: BadgeInput): number {
  return (
    tierRank(right.tier as BadgeTier) - tierRank(left.tier as BadgeTier) ||
    BADGE_ORDER.indexOf(left.badgeId as BadgeId) -
      BADGE_ORDER.indexOf(right.badgeId as BadgeId)
  );
}

/** XP per month. A gain that spans days lands on the month its record closed. */
function monthsOf(rows: { day: string; gain: number }[]): (number | null)[] {
  const months = Array<number | null>(12).fill(null);
  const indexes = rows.map((row) => Number(row.day.slice(5, 7)) - 1);
  for (let i = Math.min(...indexes); i <= Math.max(...indexes); i++) {
    months[i] = 0;
  }
  for (const [i, row] of rows.entries()) {
    months[indexes[i]] = (months[indexes[i]] ?? 0) + row.gain;
  }
  return months;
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
      case "rank":
        if (card.world.place <= 100) {
          highlights.push({ id: "rank", place: card.world.place });
        }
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
 * The order the year is told in: where it starts, how much, when, how far,
 * against whom, how steady, then what happened on the way.
 */
const STORY_ORDER: StoryCard["id"][] = [
  "tracking",
  "xp",
  "months",
  "best-day",
  "levels",
  "level-ups",
  "rank",
  "active-days",
  "streak",
  "hunts",
  "profit",
  "bosses",
  "deaths",
  "achievement-events",
  "finds",
  "badges",
];

function inStoryOrder(cards: StoryCard[]): StoryCard[] {
  return [...cards].sort(
    (left, right) =>
      STORY_ORDER.indexOf(left.id) - STORY_ORDER.indexOf(right.id),
  );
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
  const habits: PersonaInput = {
    recordedDays: 0,
    activeDays: 0,
    bestDayTimes: null,
    weekendShare: 0,
    levelsFrom: character.level,
    levelsGained: 0,
    bosses: 0,
    partyHunts: 0,
  };

  if (inWindow.length > 0) {
    const total = inWindow.reduce(
      (sum, row) => sum + asNumber(row.snapshot.xpGained),
      0,
    );
    const includesGaps = inWindow.some((row) => row.snapshot.spanDays > 1);
    if (dated[0].day > RETROSPECTIBIA_FROM) {
      cards.push({ id: "tracking", since: dated[0].day });
    }
    cards.push({
      id: "xp",
      total,
      equivalentLevel: levelForExperience(Math.max(0, total)),
      saves: inWindow.length,
      includesGaps,
    });

    const months = monthsOf(
      inWindow.map((row) => ({
        day: row.day,
        gain: asNumber(row.snapshot.xpGained),
      })),
    );
    const bestMonth = months.reduce<number>(
      (winner, xp, month) =>
        (xp ?? 0) > (months[winner] ?? 0) ? month : winner,
      0,
    );
    if (months.filter((xp) => (xp ?? 0) > 0).length >= 2) {
      cards.push({
        id: "months",
        months,
        best: bestMonth,
        xp: months[bestMonth] ?? 0,
      });
    }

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
    const average =
      singleDays.reduce(
        (sum, row) => sum + asNumber(row.snapshot.xpGained),
        0,
      ) / Math.max(1, singleDays.length);
    const times =
      best && singleDays.length >= 7
        ? asNumber(best.snapshot.xpGained) / average
        : null;
    if (best) {
      cards.push({
        id: "best-day",
        xp: asNumber(best.snapshot.xpGained),
        day: best.day,
        times,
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

    if (total > 0 && input.rank && worthShowing(input.rank.world)) {
      const { world, vocation } = input.rank;
      cards.push({
        id: "rank",
        world,
        vocation: vocation && worthShowing(vocation) ? vocation : null,
      });
    }

    const gains = inWindow.filter((row) => asNumber(row.snapshot.xpGained) > 0);
    if (gains.length > 0) {
      cards.push({
        id: "active-days",
        count: gains.length,
        gapped: gains.some((row) => row.snapshot.spanDays > 1),
        weekday: favoriteWeekday(
          gains
            .filter((row) => row.snapshot.spanDays === 1)
            .map((row) => row.day),
        ),
        heat: heatOf(
          inWindow.map((row) => ({
            day: row.day,
            gain: asNumber(row.snapshot.xpGained),
          })),
        ),
      });
    }

    const longest = inWindow.reduce<(typeof inWindow)[number] | null>(
      (winner, row) =>
        (row.snapshot.streak ?? 0) > (winner?.snapshot.streak ?? 0)
          ? row
          : winner,
      null,
    );
    const days = longest?.snapshot.streak ?? 0;
    if (longest && days >= 2) {
      const lastClosed = playedDay(closedSnapshotDateKey(now));
      cards.push({
        id: "streak",
        days,
        end: longest.day,
        ongoing:
          longest.day === end.day &&
          lastClosed <= RETROSPECTIBIA_TO &&
          daysBetween(longest.day, lastClosed) <= 1,
        startedBefore: addDays(longest.day, 1 - days) < RETROSPECTIBIA_FROM,
      });
    }

    habits.recordedDays = inWindow.reduce(
      (sum, row) => sum + Math.max(1, row.snapshot.spanDays),
      0,
    );
    habits.activeDays = gains.length;
    habits.bestDayTimes = times;
    habits.weekendShare = weekendShareOf(
      singleDays.map((row) => ({
        day: row.day,
        gain: asNumber(row.snapshot.xpGained),
      })),
    );
    habits.levelsFrom = start.snapshot.level;
    habits.levelsGained = gained;
  }

  const events = input.events
    .filter((event) => inRetrospective(instantDay(event.occurredAt)))
    .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
  const ofType = (type: string) =>
    events.filter((event) => event.type === type);

  const bosses = ofType("BOSS_DEFEATED");
  habits.bosses = bosses.length;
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

  const bestiaryUnlocked = ofType("BESTIARY_UNLOCKED").length;
  const bestiaryCompleted = ofType("BESTIARY_COMPLETED").length;
  const skills = ofType("SKILL_UP").length;
  const treasures = ofType("TREASURE_FOUND").length;
  if (bestiaryUnlocked + bestiaryCompleted + skills + treasures > 0) {
    cards.push({
      id: "finds",
      bestiaryCompleted,
      bestiaryUnlocked,
      skills,
      treasures,
    });
  }

  // The snapshots already tell the levels; the captured ones only stand in.
  const levelUps = ofType("LEVEL_UP").length;
  if (levelUps > 0 && !cards.some((card) => card.id === "levels")) {
    cards.push({ id: "level-ups", count: levelUps });
  }

  const pve = ofType("DEATH_PVE").length;
  const pvp = ofType("DEATH_PVP").length;
  if (pve + pvp > 0) cards.push({ id: "deaths", pve, pvp });

  const hunts = input.hunts.filter((hunt) =>
    inRetrospective(instantDay(hunt.huntDate)),
  );
  habits.partyHunts = hunts.filter(
    (hunt) => hunt.source === "party" && hunt.isPublic,
  ).length;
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
      publicCount: habits.partyHunts,
      privateCount: hunts.filter(
        (hunt) => hunt.source === "party" && !hunt.isPublic,
      ).length,
      soloCount: hunts.filter((hunt) => hunt.source === "solo").length,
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

  const badges = [...input.badges].sort(byBestBadge).filter((badge) => {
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

  const highlights = highlightsOf(inStoryOrder(cards));
  const persona = pickPersona(habits);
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
      ...inStoryOrder(cards),
      ...(persona ? [{ id: "persona" as const, ...persona }] : []),
      { id: "summary", highlights, persona: persona?.type ?? null },
    ],
  };
}
