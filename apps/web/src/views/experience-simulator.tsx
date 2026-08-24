"use client";
import {
  MedalIcon as Award,
  CalendarIcon as Calendar,
  TargetIcon as Target,
  TrendUpIcon as TrendingUp,
  LightningIcon as Zap,
} from "@phosphor-icons/react";
import { Button, Card, Input, Label } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { formatNumberToLocaleString } from "@/utils/format-number";
import { levelExperience } from "@/utils/level-formulae";

export default function ExperienceSimulatorView() {
  const t = useTranslations("ExperienceSimulatorPage");
  const locale = useLocale();

  const [currentLevel, setCurrentLevel] = useState<number>(300);
  const [goalLevel, setGoalLevel] = useState<number>(400);
  const [dailyExperience, setDailyExperience] = useState<number>(50000000);
  const [hoursPerDay, setHoursPerDay] = useState<number>(8);

  const [currentLevelInput, setCurrentLevelInput] = useState<string>("300");
  const [goalLevelInput, setGoalLevelInput] = useState<string>("400");
  const [dailyXpInput, setDailyXpInput] = useState<string>(() =>
    (50000000).toLocaleString(locale),
  );

  const [remainingDays, setRemainingDays] = useState<number | null>(0);
  const [remainingXP, setRemainingXP] = useState(0);
  const [currentXP, setCurrentXP] = useState(0);
  const [goalXP, setGoalXP] = useState(0);

  const XP_PRESETS = [
    { label: t("presets.casual"), xp: 10000000, hours: 4 },
    { label: t("presets.regular"), xp: 50000000, hours: 8 },
    { label: t("presets.hardcore"), xp: 150000000, hours: 14 },
    { label: t("presets.intense"), xp: 300000000, hours: 20 },
  ];

  // Perform simulator calculations in real time
  useEffect(() => {
    const cXP = Math.round(levelExperience(currentLevel));
    const gXP = Math.round(levelExperience(goalLevel));
    const remXP = Math.max(0, gXP - cXP);
    const days =
      dailyExperience > 0 ? Math.ceil(remXP / dailyExperience) : null;

    setCurrentXP(cXP);
    setGoalXP(gXP);
    setRemainingXP(remXP);
    setRemainingDays(days);
  }, [currentLevel, goalLevel, dailyExperience]);

  const xpPerHour =
    hoursPerDay > 0 ? Math.round(dailyExperience / hoursPerDay) : 0;

  const commitCurrentLevel = () => {
    const parsed = parseInt(currentLevelInput, 10);
    const val = Number.isNaN(parsed) ? currentLevel : Math.max(1, parsed);
    setCurrentLevel(val);
    setCurrentLevelInput(String(val));
    if (goalLevel <= val) {
      const newGoal = val + 1;
      setGoalLevel(newGoal);
      setGoalLevelInput(String(newGoal));
    }
  };

  const commitGoalLevel = () => {
    const parsed = parseInt(goalLevelInput, 10);
    const val = Number.isNaN(parsed)
      ? goalLevel
      : Math.max(currentLevel + 1, parsed);
    setGoalLevel(val);
    setGoalLevelInput(String(val));
  };

  const commitDailyXp = () => {
    const raw = dailyXpInput.replace(/[^0-9]/g, "");
    const parsed = parseInt(raw, 10);
    const val = Number.isNaN(parsed) ? dailyExperience : Math.max(0, parsed);
    setDailyExperience(val);
    setDailyXpInput(val.toLocaleString(locale));
  };

  const handleCalculate = () => {
    commitCurrentLevel();
    commitGoalLevel();
    commitDailyXp();
  };

  const applyPreset = (preset: (typeof XP_PRESETS)[0]) => {
    setDailyExperience(preset.xp);
    setDailyXpInput(preset.xp.toLocaleString(locale));
    setHoursPerDay(preset.hours);
  };

  // Calculate milestones (25%, 50%, 75% of the XP gap)
  const getMilestones = () => {
    if (remainingXP <= 0 || dailyExperience <= 0) return [];

    return [25, 50, 75].map((pct) => {
      const targetXP = currentXP + (remainingXP * pct) / 100;

      // Binary search the level corresponding to targetXP
      let low = currentLevel;
      let high = goalLevel;
      let foundLevel = currentLevel;

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const exp = levelExperience(mid);
        if (exp <= targetXP) {
          foundLevel = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      const xpGained = targetXP - currentXP;
      const days =
        dailyExperience > 0 ? Math.ceil(xpGained / dailyExperience) : 0;
      const date = new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(Date.now() + days * 86_400_000));

      return {
        percent: pct,
        level: foundLevel,
        days,
        date,
      };
    });
  };

  const milestones = getMilestones();

  return (
    <HydrationBoundaryCustom>
      <div className="container mx-auto flex min-h-[85vh] w-full flex-col gap-10 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
        <SharedBreadcrumb className="mb-3" items={[{ label: t("title") }]} />

        {/* Header */}
        <div className="pb-6 mb-6 border-b border-border">
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
            {t("title")}
          </h1>
          <p className="font-mono text-[12px] text-ink-3">{t("description")}</p>
        </div>

        {/* Main interactive panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sliders Console */}
          <div className="lg:col-span-7 space-y-6">
            <Card radius="md" padding="lg" className="space-y-8">
              <h3 className="text-lg font-medium tracking-tight text-ink flex items-center gap-2 border-b border-border pb-3">
                <Target className="h-5 w-5 text-sage" />{" "}
                {t("controls.parameters")}
              </h3>

              {/* Current Level */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label
                    htmlFor="current-level"
                    className="text-xs font-medium uppercase tracking-wider text-ink-3"
                  >
                    {t("form.currentLevel.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="current-level"
                      type="number"
                      value={currentLevelInput}
                      onChange={(e) => setCurrentLevelInput(e.target.value)}
                      onBlur={commitCurrentLevel}
                      onKeyDown={(e) =>
                        e.key === "Enter" && commitCurrentLevel()
                      }
                      className="min-h-11 w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-md px-2 py-1 text-ink focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("controls.currentMinimum")}
                </p>
              </div>

              {/* Goal Level */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label
                    htmlFor="goal-level"
                    className="text-xs font-medium uppercase tracking-wider text-ink-3"
                  >
                    {t("form.goalLevel.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="goal-level"
                      type="number"
                      value={goalLevelInput}
                      onChange={(e) => setGoalLevelInput(e.target.value)}
                      onBlur={commitGoalLevel}
                      onKeyDown={(e) => e.key === "Enter" && commitGoalLevel()}
                      className="min-h-11 w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-md px-2 py-1 text-ink-2 focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("controls.goalMinimum")}
                </p>
              </div>

              {/* Hunt Performance Presets */}
              <div className="space-y-3">
                <Label className="text-xs font-medium uppercase tracking-wider text-ink-3">
                  {t("controls.performance")}
                </Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {XP_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`min-h-11 text-[11px] font-medium py-2 px-1 rounded-md border transition-all ${
                        dailyExperience === preset.xp
                          ? "border-sage bg-sage-light text-sage"
                          : "border-border bg-paper-3 text-ink-3 hover:border-border-strong hover:bg-paper-2"
                      }`}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Daily XP */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label
                    htmlFor="daily-experience"
                    className="text-xs font-medium uppercase tracking-wider text-ink-3"
                  >
                    {t("form.dailyExperience.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="daily-experience"
                      type="text"
                      inputMode="numeric"
                      value={dailyXpInput}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "");
                        setDailyXpInput(
                          raw ? Number(raw).toLocaleString(locale) : "",
                        );
                      }}
                      onBlur={commitDailyXp}
                      onKeyDown={(e) => e.key === "Enter" && commitDailyXp()}
                      className="min-h-11 w-32 bg-paper border border-border text-right font-medium font-mono text-sm rounded-md px-2 py-1 text-sage focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">XP</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("controls.xpPerDayHint")}
                </p>
              </div>

              {/* Hours per Day */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label
                    htmlFor="hours-per-day"
                    className="text-xs font-medium uppercase tracking-wider text-ink-3"
                  >
                    {t("controls.hoursPerDay")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="hours-per-day"
                      type="number"
                      min={1}
                      max={24}
                      value={hoursPerDay}
                      onChange={(e) =>
                        setHoursPerDay(
                          Math.max(1, Math.min(24, Number(e.target.value))),
                        )
                      }
                      className="min-h-11 w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-md px-2 py-1 text-ink-2 focus:ring-1 focus:ring-ring focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">
                      {t("controls.hoursUnit")}
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("controls.hoursHint")}
                </p>
              </div>

              <Button
                onClick={handleCalculate}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-3 text-sm font-medium text-paper hover:opacity-90 active:scale-[0.98] transition-all border-none"
              >
                <Zap className="h-4 w-4" />
                {t("controls.calculate")}
              </Button>
            </Card>
          </div>

          {/* Results Bento Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Main Result Card */}
            <div className="relative group overflow-hidden">
              <Card
                radius="md"
                padding="lg"
                className="w-full text-center space-y-6 relative overflow-hidden"
              >
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-ink-3">
                    {t("results.estimatedTimeline")}
                  </span>
                  <div className="text-5xl font-medium text-ink font-mono tabular-nums">
                    {remainingDays === null
                      ? t("results.unavailable")
                      : t("results.duration", { days: remainingDays })}
                  </div>
                </div>

                {remainingDays !== null && (
                  <div className="flex items-center justify-center gap-3 bg-paper-3 border border-border py-3 px-4 rounded-md w-fit mx-auto">
                    <Calendar className="h-4 w-4 text-sage" />
                    <span className="text-sm font-medium text-sage">
                      {new Intl.DateTimeFormat(locale, {
                        dateStyle: "long",
                      }).format(
                        new Date(Date.now() + remainingDays * 86_400_000),
                      )}
                    </span>
                  </div>
                )}

                <div className="border-t border-border pt-4 text-xs text-ink-3 leading-relaxed text-left">
                  {remainingDays === null
                    ? t("results.unavailableDescription")
                    : t.rich("results.summary", {
                        dailyXp: formatNumberToLocaleString(
                          dailyExperience,
                          locale,
                        ),
                        currentLevel,
                        goalLevel,
                        strong: (chunks) => (
                          <span className="text-sage font-medium">
                            {chunks}
                          </span>
                        ),
                      })}
                </div>
              </Card>
            </div>

            {/* Experience Ledger Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("results.remainingXp")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {formatNumberToLocaleString(remainingXP, locale)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("results.totalGoalXp")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {formatNumberToLocaleString(goalXP, locale)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider font-mono">
                  {t("results.xpPerHour")}
                </div>
                <div className="text-base font-medium text-sage font-mono mt-1">
                  {formatNumberToLocaleString(xpPerHour, locale)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("results.weeksRequired")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {remainingDays === null
                    ? "—"
                    : (remainingDays / 7).toFixed(1)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Milestone Progression Timeline */}
        {milestones.length > 0 && (
          <div className="space-y-6 mt-4">
            <h3 className="text-xl font-medium tracking-tight text-ink flex items-center gap-2 border-b border-border pb-3">
              <TrendingUp className="h-5 w-5 text-sage" />{" "}
              {t("milestones.title")}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {milestones.map((milestone) => (
                <div
                  key={milestone.percent}
                  className="p-5 rounded-md border border-border bg-paper-3 hover:border-border-strong hover:bg-paper-2 transition-all relative overflow-hidden"
                >
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-paper-2 border border-border text-[10px] font-medium text-sage uppercase">
                      <Award className="h-3 w-3" /> {t("milestones.badge")}
                    </div>

                    <div>
                      <div className="text-[10px] font-medium text-ink-3 uppercase">
                        {t("milestones.targetLevel")}
                      </div>
                      <div className="text-2xl font-medium text-ink font-mono mt-0.5">
                        Lvl {milestone.level}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-border pt-3">
                      <div>
                        <div className="text-[9px] font-medium text-ink-3 uppercase">
                          {t("milestones.daysRemaining")}
                        </div>
                        <div className="text-xs font-medium text-sage font-mono mt-0.5">
                          {t("results.duration", { days: milestone.days })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] font-medium text-ink-3 uppercase">
                          {t("milestones.date")}
                        </div>
                        <div className="text-xs font-medium text-ink mt-0.5">
                          {milestone.date}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <PartnershipCard
          placement="experience-simulator-results"
          className="mt-8"
        />
      </div>
    </HydrationBoundaryCustom>
  );
}
