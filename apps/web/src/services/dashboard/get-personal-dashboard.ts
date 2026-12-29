import {
  addDays,
  closedSnapshotDateKey,
  comparisonWeek,
  daysBetween,
  huntingHabits,
  lastServerSaveDay,
  nextServerSave,
  playedDay,
  progressionDays,
  rankNextSteps,
  tibiaDataEndpoint,
  weekChallenge,
} from "@tibiarise/shared";
import { closestAchievement } from "@/domains/dashboard/achievement";
import { estimateXp, levelSince, levelXp } from "@/domains/dashboard/estimate";
import {
  type DashboardHunt,
  huntRecords,
  PLACE_MIN_HUNTS,
  rankPlaces,
  rates,
  recentHunts,
  selfComparison,
} from "@/domains/dashboard/hunts";
import {
  bestLevelWeek,
  daySeries,
  levelSeries,
  levelsGained,
  monthSummary,
  weekStartOf,
} from "@/domains/dashboard/series";
import { getPetState } from "@/domains/pet/pet-state";
import { prisma } from "@/lib/db";
import type {
  DashboardCharacter,
  PersonalDashboard,
  RangeData,
} from "@/models/personal-dashboard.model";
import {
  AVATAR_PHOTO_SELECT,
  withAvatarPhoto,
} from "@/services/character-images/avatar-photo";
import { getCharacterUnifiedProfit } from "@/services/profit/get-unified-profit";

const HISTORY_DAYS = 400;
const WEEKS = 8;

type Viewer = {
  userId: string;
  email: string;
  riselings: boolean;
  /** The character picked before, if it still belongs to the account. */
  selectedId?: string | null;
  now?: Date;
};

/** The verified characters of the account, the picked one first resolved. */
async function loadCharacters(userId: string) {
  const rows = await prisma.character.findMany({
    where: { userId, verified: true },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    include: { images: AVATAR_PHOTO_SELECT, achievements: true },
  });
  return rows.map(withAvatarPhoto);
}

/**
 * Everything the personal dashboard shows for one character, read from rows
 * already computed. Null without a verified character: the account then keeps
 * the page that guides the verification.
 */
export async function getPersonalDashboard({
  userId,
  email,
  riselings,
  selectedId,
  now = new Date(),
}: Viewer): Promise<PersonalDashboard | null> {
  const rows = await loadCharacters(userId);
  if (rows.length === 0) return null;
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];
  const characters = rows.map(
    (row): DashboardCharacter => ({
      id: row.id,
      name: row.name,
      world: row.world,
      vocation: row.vocation,
      level: row.level,
      avatarUrl: row.photoUrl,
      frameTier: row.frameTier ?? "none",
      hasPreviousOwnerData: row.previousOwnerId !== null,
    }),
  );

  const today = lastServerSaveDay(now);
  const weekStart = weekStartOf(today);
  const monthStart = addDays(today, -29);
  const yearStart = addDays(today, 1 - HISTORY_DAYS);

  const [snapshots, readings, entries, setting, profit, party, pet] =
    await Promise.all([
      prisma.dailyExperience.findMany({
        where: { characterId: selected.id, dateKey: { gte: yearStart } },
        orderBy: { dateKey: "asc" },
        select: {
          value: true,
          level: true,
          date: true,
          dateKey: true,
        },
      }),
      prisma.dailyCharacterLevel.findMany({
        where: { characterId: selected.id, dateKey: { gte: yearStart } },
        orderBy: { observedAt: "asc" },
      }),
      prisma.profitEntry.findMany({
        where: {
          characterId: selected.id,
          huntDate: { gte: new Date(`${yearStart}T00:00:00Z`) },
        },
        orderBy: { huntDate: "desc" },
        select: {
          huntName: true,
          huntDate: true,
          huntDuration: true,
          xpGained: true,
          netProfit: true,
          createdAt: true,
        },
      }),
      prisma.characterDashboardSetting.findFirst({
        where: { characterId: selected.id, userId },
      }),
      getCharacterUnifiedProfit({
        characterId: selected.id,
        isViewerOwner: true,
      }),
      loadParty(userId),
      riselings ? getPetState(prisma, email) : null,
    ]);

  const hunts: DashboardHunt[] = entries.map((entry) => ({
    name: entry.huntName,
    day: entry.huntDate.toISOString().slice(0, 10),
    xp: entry.xpGained === null ? null : Number(entry.xpGained),
    minutes: entry.huntDuration,
    profit: Number(entry.netProfit),
  }));
  const total =
    hunts.length < HISTORY_DAYS
      ? await prisma.profitEntry.count({ where: { characterId: selected.id } })
      : hunts.length;

  // In the highscores while the latest closed cycle still has a row.
  const latest = snapshots.at(-1);
  const highscore =
    !!latest?.dateKey && latest.dateKey >= closedSnapshotDateKey(now);

  const levelByDay = new Map<string, number>();
  for (const row of snapshots) {
    if (row.dateKey) levelByDay.set(playedDay(row.dateKey), row.level);
  }
  for (const row of readings) {
    levelByDay.set(lastServerSaveDay(row.observedAt), row.level);
  }

  let level: number;
  let xp: number;
  let outside: PersonalDashboard["outside"] = null;
  if (highscore && latest) {
    level = latest.level;
    xp = Number(latest.value);
  } else {
    const last = readings.at(-1);
    level = last?.level ?? selected.level;
    const confirmedAt =
      last?.observedAt ?? selected.verifiedAt ?? selected.createdAt;
    const estimate = estimateXp({
      level,
      since: levelSince(level, readings) ?? confirmedAt,
      exact:
        setting?.exactXp != null && setting.exactXpAt
          ? { xp: Number(setting.exactXp), at: setting.exactXpAt }
          : null,
      hunts: entries.map((entry, index) => ({
        day: hunts[index].day,
        xp: hunts[index].xp,
        savedAt: entry.createdAt,
      })),
    });
    xp = estimate.xp;
    const attempts = [
      selected.levelCronAttemptAt,
      selected.levelVisitAttemptAt,
    ].filter((at): at is Date => at !== null);
    outside = {
      confirmedAt: confirmedAt.toISOString(),
      reading:
        lastServerSaveDay(confirmedAt) === today
          ? "today"
          : attempts.some((at) => lastServerSaveDay(at) === today)
            ? "failed"
            : "pending",
      exactAt: estimate.exactAt?.toISOString() ?? null,
      minXp: levelXp(level),
      maxXp: levelXp(level + 1) - 1,
    };
  }

  // Gains. A row that spans missing snapshots is several days, so it is left
  // out rather than drawn as one.
  const gains = new Map<string, number>();
  if (highscore) {
    for (const day of progressionDays(snapshots, now)) {
      if (day.spanDays === 1) gains.set(day.day, day.experience);
    }
    // Right after the save the open cycle has no row yet.
    if (!gains.has(today) && latest?.dateKey === today) gains.set(today, 0);
  }
  const dailyXp = [...gains].map(([day, value]) => ({ day, xp: value }));
  const month = highscore
    ? daySeries(addDays(today, -30), addDays(today, -1), gains)
    : null;

  const achievementRows = selected.achievements.map((row) => ({
    badgeId: row.badgeId,
    tier: row.tier,
    bestValue: Number(row.bestValue),
    percentile: row.percentile,
  }));
  const achievement = closestAchievement(achievementRows);

  const levels30 = levelSeries(monthStart, today, levelByDay);
  const goalLevel =
    setting?.goalLevel && setting.goalLevel > level
      ? setting.goalLevel
      : Math.floor(level / 100) * 100 + 100;

  const steps = rankNextSteps({
    now,
    level,
    xp,
    estimated: !highscore,
    dailyXp,
    hunts,
    streak: highscore ? selected.streak : 0,
    nextAchievement: achievement,
    goal: { targetLevel: goalLevel },
  });
  const habits = huntingHabits(hunts, today);

  // The forecast uses the XP of the last 30 days; outside the highscores the
  // hunts are all there is.
  const monthGain = month
    ? monthSummary(month).average
    : recentHunts(hunts, today).reduce((sum, h) => sum + (h.xp ?? 0), 0) / 30;
  const goalXp = levelXp(goalLevel);
  const goalFloor = levelXp(
    setting?.goalLevel === goalLevel ? level : goalLevel - 100,
  );

  const weekDays = daySeries(weekStart, addDays(weekStart, 6), gains);
  const record = weekChallenge(dailyXp, today)?.recordXp ?? null;

  const thisWeek = hunts.filter((h) => h.day >= weekStart && h.day <= today);
  const lastWeek = hunts.filter(
    (h) => h.day >= addDays(weekStart, -7) && h.day < weekStart,
  );
  const monthHunts = recentHunts(hunts, today);
  const weekLevels = levelsGained(
    levels30.filter((d) => d.day >= weekStart),
  )?.levels;
  const monthLevels = levelsGained(levels30);

  const profitMonth = (profit?.entries ?? []).filter(
    (entry) => entry.huntDay >= monthStart,
  );
  const character = characters.find((c) => c.id === selected.id);
  if (!character) return null;

  const needsTibiaCom = !highscore || total === 0;

  return {
    now: now.toISOString(),
    today,
    characters,
    character: { ...character, level },
    highscore,
    level,
    lostLevel: [...levelByDay].some(
      ([day, value]) => day >= addDays(today, -7) && value > level,
    ),
    xp,
    estimated: !highscore,
    outside,
    // An estimate stopped at the next level says nothing about what is left.
    steps:
      outside && xp >= outside.maxXp
        ? steps.filter((step) => step.kind !== "next-level")
        : steps,
    pace: habits ? habits.xpPerMinute * 60 : null,
    minutesToSave: Math.floor(
      (nextServerSave(now).getTime() - now.getTime()) / 60_000,
    ),
    achievement,
    goal: {
      level: goalLevel,
      own: setting?.goalLevel === goalLevel,
      days:
        monthGain > 0 && goalXp > xp
          ? Math.ceil((goalXp - xp) / monthGain)
          : null,
      progress: Math.max(
        0,
        Math.min(1, (xp - goalFloor) / Math.max(1, goalXp - goalFloor)),
      ),
    },
    weekXp: highscore
      ? {
          days: weekDays,
          record,
        }
      : null,
    levelDays: highscore ? null : levels30,
    levelsInMonth: monthLevels?.levels ?? null,
    month: month ? { days: month, ...monthSummary(month) } : null,
    range: highscore ? await loadRange(selected, now) : null,
    hunts: {
      total,
      paced: Math.min(
        PLACE_MIN_HUNTS,
        monthHunts.filter((h) => rates([h]).xpPerHour !== null).length,
      ),
      thisWeek: thisWeek.length,
      lastWeek: lastWeek.length,
      places: rankPlaces(monthHunts),
      self: selfComparison({
        hunts,
        today,
        weekStart,
        levels: {
          week: weekLevels ?? null,
          month: monthLevels?.levels ?? null,
          monthDays: monthLevels?.days ?? 0,
        },
      }),
      records: { ...huntRecords(hunts), levels: bestLevelWeek(levelByDay) },
    },
    profit30: {
      net: profitMonth.reduce((sum, entry) => sum + entry.netProfit, 0),
      hunts: profitMonth.filter((entry) => entry.type !== "drop").length,
    },
    trackedDays: Math.max(
      1,
      selected.trackedDays,
      daysBetween(lastServerSaveDay(selected.createdAt), today),
    ),
    achievements: needsTibiaCom
      ? await loadTibiaComAchievements(selected.name)
      : null,
    party,
    pet,
  };
}

async function loadParty(userId: string): Promise<PersonalDashboard["party"]> {
  const party = await prisma.party.findFirst({
    where: { isActive: true, members: { some: { userId } } },
    select: { id: true, name: true, _count: { select: { members: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (!party) return null;
  const sum = await prisma.huntSession.aggregate({
    where: { partyId: party.id },
    _sum: { balance: true },
  });
  return {
    id: party.id,
    name: party.name,
    net: Number(sum._sum.balance ?? 0),
    members: party._count.members,
  };
}

/** Points and titles only exist on tibia.com. Cached like the profile's read. */
async function loadTibiaComAchievements(name: string) {
  try {
    const response = await fetch(
      tibiaDataEndpoint.character(name, process.env.TIBIA_DATA_API_URL),
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(3000) },
    );
    if (!response.ok) return null;
    const live = (await response.json())?.character?.character;
    if (typeof live?.achievement_points !== "number") return null;
    return {
      points: live.achievement_points,
      titles: Number(live.unlocked_titles ?? 0),
    };
  } catch {
    return null;
  }
}

/** The week's percentile the cron computed. A failure hides only this block. */
export async function loadRange(
  character: { id: string; vocation: string | null },
  now: Date,
): Promise<RangeData | "error" | null> {
  try {
    const { weekStart } = comparisonWeek(now);
    const rows = await prisma.weeklyCharacterRange.findMany({
      where: { characterId: character.id, weekStart: { lte: weekStart } },
      orderBy: { weekStart: "desc" },
      take: WEEKS,
      include: {
        neighbours: {
          orderBy: { slot: "asc" },
          include: { neighbour: { select: { name: true, vocation: true } } },
        },
      },
    });
    const current = rows[0];
    // A week older than the previous one says nothing about now.
    if (!current || current.weekStart < addDays(weekStart, -7)) return null;
    const previous = rows.find(
      (row) => row.weekStart === addDays(current.weekStart, -7),
    );
    return {
      vocation: character.vocation,
      anyVocation: current.anyVocation,
      widened: current.anyVocation || current.bandPct > 10,
      fromLevel: Math.ceil((current.level * (100 - current.bandPct)) / 100),
      toLevel: Math.floor((current.level * (100 + current.bandPct)) / 100),
      insufficient: current.insufficient,
      cohortSize: current.cohortSize,
      position: current.position,
      percentile: current.percentile,
      previous:
        previous?.position != null
          ? { position: previous.position, percentile: previous.percentile }
          : null,
      weeklyXp: Number(current.weeklyXp),
      distribution: current.distribution,
      characterBar: current.characterBar,
      neighbours: current.neighbours.map((n) => ({
        id: n.neighbourId,
        name: n.neighbour.name,
        vocation: n.neighbour.vocation,
        position: n.position,
        weeklyXp: Number(n.weeklyXp),
        slot: n.slot,
      })),
      history: rows
        .filter((row) => !row.insufficient && row.position !== null)
        .map((row) => ({
          weekStart: row.weekStart,
          share: (row.position as number) / row.cohortSize,
        }))
        .reverse(),
    };
  } catch (error) {
    console.error("Could not load the week's range", error);
    return "error";
  }
}
