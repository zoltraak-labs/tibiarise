"use client";
import { ArrowDown, ArrowUp, Minus } from "@phosphor-icons/react";
import { Card, Skeleton } from "@tibiarise/ui";
import moment from "moment";
import { useTranslations } from "next-intl";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";

export const ProgressLog = () => {
  const t = useTranslations("CharacterPage.progressLog");
  const { data, isLoading } = useGetCharacterData();
  const bestDayEver = data?.bestDayEver;

  const experienceTable =
    data?.experienceTable && data.experienceTable.length > 0
      ? data.experienceTable
      : [
          {
            date: new Date(),
            experience: 0,
            level: Number(data?.character?.level) || 0,
            totalExperience: 0,
            vocationRank: "",
          },
        ];

  const weeklyExperience = experienceTable.slice(0, 7);

  const totalExperienceMonth = experienceTable.reduce(
    (acc, curr) => ({ experience: acc.experience + curr.experience }),
    { experience: 0 },
  ).experience;

  const lastWeekXP = weeklyExperience.reduce(
    (acc, curr) => ({ experience: acc.experience + curr.experience }),
    { experience: 0 },
  ).experience;

  const averageXPByDay = totalExperienceMonth / experienceTable.length;
  const averageXPByWeek = totalExperienceMonth / 4;

  const sortedExperience = [...experienceTable].sort(
    (a, b) => b.experience - a.experience,
  );
  const totalLevels: number =
    experienceTable[0].level -
    experienceTable[experienceTable.length - 1].level;
  const activeDays = experienceTable.filter((e) => e.experience > 0).length;

  if (isLoading) {
    return (
      <Card radius="md" padding="md">
        <div className="grid grid-cols-2 gap-3">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-[var(--radius-sm)]" />
          ))}
        </div>
      </Card>
    );
  }

  const stats = [
    {
      l: t("xpGained"),
      v: formatNumberToLocale(totalExperienceMonth),
      dir: Math.sign(totalExperienceMonth),
    },
    {
      l: t("lastWeekXP"),
      v: formatNumberToLocale(lastWeekXP),
      dir: null,
    },
    {
      l: t("averageXPByDay"),
      v: formatNumberToLocale(averageXPByDay),
      dir: null,
    },
    {
      l: t("averageXPByWeek"),
      v: formatNumberToLocale(averageXPByWeek),
      dir: null,
    },
    {
      l: t("bestXPMonth"),
      v: `+${formatNumberToLocale(sortedExperience[0].experience)}`,
      dir: 1,
      sub: moment(sortedExperience[0].date).subtract(1, "day").format("DD/MM"),
    },
    {
      l: t("levelsGained"),
      v: totalLevels,
      dir: Math.sign(totalLevels),
      isLevel: true,
    },
    {
      l: t("bestXPTracked"),
      v: bestDayEver ? `+${formatNumberToLocale(bestDayEver.xp)}` : "—",
      dir: bestDayEver ? 1 : null,
      sub: bestDayEver
        ? moment(bestDayEver.date).subtract(1, "day").format("DD/MM/YY")
        : undefined,
    },
    {
      l: t("activeDays"),
      v: `${activeDays} / ${experienceTable.length}`,
      dir: null,
    },
  ];

  return (
    <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-medium text-ink">{t("title")}</div>
        <div className="font-mono text-[10px] bg-ink text-paper px-2.5 py-1 rounded-sm font-medium">
          {t("lastMonthLabel")}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div
            key={s.l}
            className="bg-paper-3 border border-border rounded-sm px-3 py-2.5"
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3 mb-1.5">
              {s.l}
            </div>
            <div
              className={`font-mono text-[13px] font-medium flex items-center gap-1 ${
                s.dir === 1
                  ? "text-sage"
                  : s.dir === -1
                    ? "text-terra"
                    : "text-ink"
              }`}
            >
              {s.isLevel && s.dir === 1 && <ArrowUp size={11} weight="bold" />}
              {s.isLevel && s.dir === 0 && <Minus size={11} weight="bold" />}
              {s.isLevel && s.dir === -1 && (
                <ArrowDown size={11} weight="bold" />
              )}
              {s.v}
              {s.sub && (
                <span className="text-ink-3 text-[9px] font-normal ml-0.5">
                  ({s.sub})
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
