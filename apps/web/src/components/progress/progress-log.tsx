"use client";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { ArrowDown, ArrowUp, Minus, Calendar, Trophy, Award, Zap, TrendingUp, BarChart3, Flame, Target } from "lucide-react";
import clsx from "clsx";
import moment from "moment";
import { useTranslations } from "next-intl";
import { Badge } from "../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";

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

  const experienceTableCopy = [...experienceTable];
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

  const sortedExperience = experienceTableCopy.sort(
    (a, b) => b.experience - a.experience,
  );

  const totalLevels: number | undefined =
    experienceTable[0].level -
    experienceTable[experienceTable.length - 1].level;

  const activeDays = experienceTable.filter((e) => e.experience > 0).length;
  const consistencyPct = experienceTable.length > 0
    ? Math.round((activeDays / experienceTable.length) * 100)
    : 0;

  if (isLoading) {
    return (
      <Card className="border-white/5 bg-white/[0.02] backdrop-blur-md rounded-3xl shadow-2xl flex flex-col h-full">
        <CardHeader className="pb-2">
          <div className="flex flex-col-reverse md:flex-row gap-2 justify-between items-center">
            <Skeleton className="h-6 w-32 rounded bg-white/10" />
            <Skeleton className="h-6 w-24 rounded-full bg-white/10" />
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col justify-center gap-4 pt-4 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Skeleton key={i} className="h-16 rounded-2xl bg-white/10" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const StatCapsule = ({
    icon: Icon,
    label,
    value,
    extra,
    accentClass
  }: {
    icon: any;
    label: string;
    value: React.ReactNode;
    extra?: React.ReactNode;
    accentClass?: string;
  }) => (
    <div className="flex items-center gap-4 p-4 glass-premium rounded-2xl border border-border/40 dark:border-white/5 bg-muted/20 dark:bg-white/[0.01] hover:bg-muted/40 dark:hover:bg-white/[0.02] hover:-translate-y-0.5 transition-all duration-300 group">
      <div className={clsx("p-2.5 rounded-xl border border-border/40 dark:border-white/5 bg-background dark:bg-white/[0.02] transition-colors", accentClass)}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-wider font-black text-muted-foreground">{label}</div>
        <div className="text-base font-black text-foreground mt-0.5 truncate flex items-baseline gap-1.5">
          {value}
          {extra}
        </div>
      </div>
    </div>
  );

  return (
    <Card className="border-white/5 bg-white/[0.01] backdrop-blur-md rounded-3xl shadow-2xl transition-all duration-500 hover:border-[#A78BFA]/20 flex flex-col h-full relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#A78BFA]/2 to-transparent opacity-50 pointer-events-none" />
      <CardHeader className="pb-4 relative z-10">
        <div className="flex flex-col-reverse md:flex-row gap-2 justify-between items-center">
          <CardTitle className="font-heading font-black text-xl text-foreground">{t("title")}</CardTitle>
          <Badge className="w-fit bg-[#A78BFA]/10 text-[#A78BFA] border border-[#A78BFA]/20 hover:bg-[#A78BFA]/25 font-bold px-3 py-1 rounded-xl">
            {t("lastMonthLabel")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col justify-center pt-2 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StatCapsule
            icon={TrendingUp}
            label={t("xpGained")}
            value={formatNumberToLocale(totalExperienceMonth)}
            accentClass="text-primary"
          />
          <StatCapsule
            icon={Calendar}
            label={t("lastWeekXP")}
            value={formatNumberToLocale(lastWeekXP)}
            accentClass="text-secondary"
          />
          <StatCapsule
            icon={Zap}
            label={t("averageXPByDay")}
            value={<span className="font-mono">{formatNumberToLocale(averageXPByDay)}</span>}
            accentClass="text-success"
          />
          <StatCapsule
            icon={BarChart3}
            label={t("averageXPByWeek")}
            value={<span className="font-mono">{formatNumberToLocale(averageXPByWeek)}</span>}
            accentClass="text-primary"
          />
          <StatCapsule
            icon={Trophy}
            label={t("bestXPMonth")}
            value={<span className="text-success font-mono font-bold">+{formatNumberToLocale(sortedExperience[0].experience)}</span>}
            extra={<span className="text-muted-foreground/60 text-[10px] font-bold">({moment(sortedExperience[0].date).subtract(1, "day").format("DD/MM")})</span>}
            accentClass="text-warning"
          />
          <StatCapsule
            icon={Award}
            label={t("levelsGained")}
            value={
              <span className={clsx(
                "font-black font-mono flex items-center gap-1",
                Math.sign(totalLevels) === 1
                  ? "text-success"
                  : Math.sign(totalLevels) === 0
                    ? "text-muted-foreground"
                    : "text-destructive"
              )}>
                {Math.sign(totalLevels) === 1 ? (
                  <ArrowUp className="w-4 h-4" strokeWidth={3} />
                ) : Math.sign(totalLevels) === 0 ? (
                  <Minus className="w-4 h-4" strokeWidth={3} />
                ) : (
                  <ArrowDown className="w-4 h-4" strokeWidth={3} />
                )}
                {totalLevels}
              </span>
            }
            accentClass="text-secondary"
          />
          <StatCapsule
            icon={Flame}
            label={t("bestXPTracked")}
            value={
              bestDayEver
                ? <span className="text-amber-400 font-mono font-bold">+{formatNumberToLocale(bestDayEver.xp)}</span>
                : <span className="text-muted-foreground">—</span>
            }
            extra={bestDayEver ? <span className="text-muted-foreground/60 text-[10px] font-bold">({moment(bestDayEver.date).subtract(1, "day").format("DD/MM/YY")})</span> : undefined}
            accentClass="text-amber-400"
          />
          <StatCapsule
            icon={Target}
            label={t("activeDays")}
            value={
              <span className="font-mono font-bold">
                <span className="text-foreground">{activeDays}</span>
                <span className="text-muted-foreground text-sm font-semibold"> / {experienceTable.length} days</span>
              </span>
            }
            extra={<span className="text-[10px] font-bold text-emerald-400/80">{consistencyPct}%</span>}
            accentClass="text-emerald-400"
          />
        </div>
      </CardContent>
    </Card>
  );
};
