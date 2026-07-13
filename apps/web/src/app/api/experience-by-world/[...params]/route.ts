import { unstable_cache } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export interface ExperienceGain {
  characterId: string;
  characterName: string;
  level: number;
  world: string;
  vocation: string | null;
  experienceGained: number;
  experiencePerHour: number;
  percentageGain: number;
}

interface TimePeriod {
  startDate: Date;
  endDate: Date;
  label: string;
}

// Tibia server save is daily at 10:00 CEST = 08:00 UTC.
// All XP windows are anchored to this boundary so each "day" is exactly one server save cycle.
function getServerSaveUTC(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(8, 0, 0, 0);
  return d;
}

function getTimePeriods(): {
  yesterday: TimePeriod;
  lastWeek: TimePeriod;
  lastMonth: TimePeriod;
} {
  const now = new Date();

  // Current server save boundary: today at 08:00 UTC (or yesterday's if cron runs before 08:00 UTC)
  const currentSave = getServerSaveUTC(now);
  if (now < currentSave) {
    currentSave.setUTCDate(currentSave.getUTCDate() - 1);
  }

  const previousSave = new Date(currentSave);
  previousSave.setUTCDate(previousSave.getUTCDate() - 1);

  const weekAgoSave = new Date(currentSave);
  weekAgoSave.setUTCDate(weekAgoSave.getUTCDate() - 7);

  const monthAgoSave = new Date(currentSave);
  monthAgoSave.setUTCMonth(monthAgoSave.getUTCMonth() - 1);

  return {
    yesterday: {
      startDate: previousSave,
      endDate: currentSave,
      label: "daily",
    },
    lastWeek: { startDate: weekAgoSave, endDate: currentSave, label: "weekly" },
    lastMonth: {
      startDate: monthAgoSave,
      endDate: currentSave,
      label: "monthly",
    },
  };
}

type RawExperienceGainRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  experienceGained: bigint;
  level: number;
};

async function calculateExperienceGains(
  world: string,
  startDate: Date,
  endDate: Date,
): Promise<ExperienceGain[]> {
  const rows = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL statement_timeout = '15s'`;
    return tx.$queryRaw<RawExperienceGainRow[]>`
      SELECT
        de."characterId",
        c.name        AS "characterName",
        c.vocation,
        de.world,
        SUM(de."xpGained")::bigint AS "experienceGained",
        MAX(de.level) AS level
      FROM "DailyExperience" de
      JOIN "Character" c ON c.id = de."characterId"
      WHERE de.world = ${world}
        AND de."createdAt" >= ${startDate}
        AND de."createdAt" <= ${endDate}
        AND de."xpGained" > 0
      GROUP BY de."characterId", c.name, c.vocation, de.world
      ORDER BY "experienceGained" DESC
      LIMIT 100
    `;
  });

  const periodHours =
    (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);

  return rows.map((row) => {
    const expGained = Number(row.experienceGained);
    const expPerHour =
      periodHours > 0 ? Math.round(expGained / periodHours) : expGained;

    return {
      characterId: row.characterId,
      characterName: row.characterName,
      level: row.level,
      vocation: row.vocation,
      world: row.world,
      experienceGained: expGained,
      experiencePerHour: expPerHour,
      percentageGain: 0,
    };
  });
}

const getCachedExperienceGains = unstable_cache(
  async (world: string, startDateISO: string, endDateISO: string) =>
    calculateExperienceGains(
      world,
      new Date(startDateISO),
      new Date(endDateISO),
    ),
  ["leaderboard"],
  { revalidate: 600 },
);

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ params: string[] }> },
) {
  const { params: routeParams } = await params;

  if (!routeParams || routeParams.length === 0) {
    return NextResponse.json(
      { error: "World parameter is required" },
      { status: 400 },
    );
  }

  const world = routeParams[0];
  const period = routeParams[1] as "daily" | "weekly" | "monthly" | undefined;

  try {
    const periods = getTimePeriods();

    if (period) {
      let timePeriod: TimePeriod;
      switch (period) {
        case "daily":
          timePeriod = periods.yesterday;
          break;
        case "weekly":
          timePeriod = periods.lastWeek;
          break;
        case "monthly":
          timePeriod = periods.lastMonth;
          break;
        default:
          return NextResponse.json(
            { error: `Invalid period: ${period}` },
            { status: 400 },
          );
      }

      const gains = await getCachedExperienceGains(
        world,
        timePeriod.startDate.toISOString(),
        timePeriod.endDate.toISOString(),
      );

      return NextResponse.json({
        world,
        period: {
          type: period,
          startDate: timePeriod.startDate,
          endDate: timePeriod.endDate,
        },
        topGainers: gains,
      });
    }

    const [yesterdayGains, weeklyGains, monthlyGains] = await Promise.all([
      getCachedExperienceGains(
        world,
        periods.yesterday.startDate.toISOString(),
        periods.yesterday.endDate.toISOString(),
      ),
      getCachedExperienceGains(
        world,
        periods.lastWeek.startDate.toISOString(),
        periods.lastWeek.endDate.toISOString(),
      ),
      getCachedExperienceGains(
        world,
        periods.lastMonth.startDate.toISOString(),
        periods.lastMonth.endDate.toISOString(),
      ),
    ]);

    return NextResponse.json({
      world,
      periods: {
        yesterday: {
          startDate: periods.yesterday.startDate,
          endDate: periods.yesterday.endDate,
          topGainers: yesterdayGains,
        },
        lastWeek: {
          startDate: periods.lastWeek.startDate,
          endDate: periods.lastWeek.endDate,
          topGainers: weeklyGains,
        },
        lastMonth: {
          startDate: periods.lastMonth.startDate,
          endDate: periods.lastMonth.endDate,
          topGainers: monthlyGains,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching experience by world:", error);
    return NextResponse.json(
      { error: "Failed to fetch experience data" },
      { status: 500 },
    );
  }
}
