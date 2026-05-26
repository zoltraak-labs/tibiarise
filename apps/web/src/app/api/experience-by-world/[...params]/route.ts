import { prisma } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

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

function getTimePeriods(): {
  yesterday: TimePeriod;
  lastWeek: TimePeriod;
  lastMonth: TimePeriod;
} {
  const today = new Date();
  today.setHours(23, 59, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  weekAgo.setHours(0, 0, 0, 0);

  const monthAgo = new Date(today);
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  monthAgo.setHours(0, 0, 0, 0);

  return {
    yesterday: { startDate: yesterday, endDate: today, label: "daily" },
    lastWeek: { startDate: weekAgo, endDate: today, label: "weekly" },
    lastMonth: { startDate: monthAgo, endDate: today, label: "monthly" },
  };
}

type RawExperienceGainRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  startValue: bigint;
  endValue: bigint;
  level: number;
  startCreatedAt: Date;
  endCreatedAt: Date;
};

async function calculateExperienceGains(
  world: string,
  startDate: Date,
  endDate: Date,
): Promise<ExperienceGain[]> {
  const rows = await prisma.$queryRaw<RawExperienceGainRow[]>`
    SELECT
      c.id                  AS "characterId",
      c.name                AS "characterName",
      c.vocation,
      c.world,
      start_exp.value       AS "startValue",
      end_exp.value         AS "endValue",
      end_exp.level,
      start_exp."createdAt" AS "startCreatedAt",
      end_exp."createdAt"   AS "endCreatedAt"
    FROM "Character" c
    INNER JOIN LATERAL (
      SELECT value, level, "createdAt" FROM "DailyExperience"
      WHERE "characterId" = c.id AND "createdAt" >= ${startDate}
      ORDER BY "createdAt" ASC LIMIT 1
    ) start_exp ON true
    INNER JOIN LATERAL (
      SELECT value, level, "createdAt" FROM "DailyExperience"
      WHERE "characterId" = c.id AND "createdAt" <= ${endDate}
      ORDER BY "createdAt" DESC LIMIT 1
    ) end_exp ON true
    WHERE c.world ILIKE ${world}
      AND end_exp.value > start_exp.value
    ORDER BY (end_exp.value - start_exp.value) DESC
    LIMIT 100
  `;

  return rows.map((row) => {
    const expGained = Number(row.endValue) - Number(row.startValue);
    const hoursDiff =
      (row.endCreatedAt.getTime() - row.startCreatedAt.getTime()) /
      (1000 * 60 * 60);
    const expPerHour =
      hoursDiff > 0 ? Math.round(expGained / hoursDiff) : expGained;
    const percentageGain = (expGained / Number(row.startValue)) * 100;

    return {
      characterId: row.characterId,
      characterName: row.characterName,
      level: row.level,
      vocation: row.vocation,
      world: row.world,
      experienceGained: expGained,
      experiencePerHour: expPerHour,
      percentageGain: parseFloat(percentageGain.toFixed(2)),
    };
  });
}

const getCachedExperienceGains = unstable_cache(
  async (world: string, startDateISO: string, endDateISO: string) =>
    calculateExperienceGains(world, new Date(startDateISO), new Date(endDateISO)),
  ["leaderboard"],
  { revalidate: 600 },
);

export async function GET(
  request: NextRequest,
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
