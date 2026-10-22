"use client";
import {
  MedalIcon as Award,
  CalendarIcon as Calendar,
  CheckIcon as Check,
  TargetIcon as Target,
  TrendUpIcon as TrendingUp,
  LightningIcon as Zap,
} from "@phosphor-icons/react";
import { Button, Card, Input, Label } from "@tibiarise/ui";
import moment from "moment";
import { useTranslations } from "next-intl";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { formatNumberToLocale } from "@/utils/format-number";
import { levelExperience } from "@/utils/level-formulae";

export default function ExperienceSimulatorView() {
  const t = useTranslations("ExperienceSimulatorPage");

  const [currentLevel, setCurrentLevel] = useState<number>(300);
  const [goalLevel, setGoalLevel] = useState<number>(400);
  const [dailyExperience, setDailyExperience] = useState<number>(50000000);
  const [hoursPerDay, setHoursPerDay] = useState<number>(8);

  const [currentLevelInput, setCurrentLevelInput] = useState<string>("300");
  const [goalLevelInput, setGoalLevelInput] = useState<string>("400");
  const [dailyXpInput, setDailyXpInput] = useState<string>("50,000,000");

  const [remainingDays, setRemainingDays] = useState(0);
  const [remainingXP, setRemainingXP] = useState(0);
  const [currentXP, setCurrentXP] = useState(0);
  const [goalXP, setGoalXP] = useState(0);

  const resultRef = useRef<HTMLDivElement>(null);
  const [simulationRun, setSimulationRun] = useState(0);
  const [showResultPulse, setShowResultPulse] = useState(false);

  // Select the whole value so a tap or click lets the user type over it
  const selectOnFocus = (event: React.FocusEvent<HTMLInputElement>) =>
    event.currentTarget.select();

  const XP_PRESETS = [
    { label: t("presets.casual"), xp: 10000000, hours: 4 },
    { label: t("presets.regular"), xp: 50000000, hours: 8 },
    { label: t("presets.hardcore"), xp: 150000000, hours: 14 },
    { label: t("presets.noLifer"), xp: 300000000, hours: 20 },
  ];

  // Perform simulator calculations in real time
  useEffect(() => {
    const cXP = Math.round(levelExperience(currentLevel));
    const gXP = Math.round(levelExperience(goalLevel));
    const remXP = Math.max(0, gXP - cXP);
    const days = dailyExperience > 0 ? Math.ceil(remXP / dailyExperience) : 0;

    setCurrentXP(cXP);
    setGoalXP(gXP);
    setRemainingXP(remXP);
    setRemainingDays(days);
  }, [currentLevel, goalLevel, dailyExperience]);

  // Restart the result highlight on every run, then clear it shortly after
  useEffect(() => {
    if (simulationRun === 0) return;
    setShowResultPulse(true);
    const timeout = setTimeout(() => setShowResultPulse(false), 1500);
    return () => clearTimeout(timeout);
  }, [simulationRun]);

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
    setDailyXpInput(val.toLocaleString("en-US"));
  };

  const handleCalculate = () => {
    commitCurrentLevel();
    commitGoalLevel();
    commitDailyXp();
    // Results update live, so give every click a visible effect: replay the
    // results animation, confirm on the button, and bring the timeline into view
    setSimulationRun((run) => run + 1);
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const applyPreset = (preset: (typeof XP_PRESETS)[0]) => {
    setDailyExperience(preset.xp);
    setDailyXpInput(preset.xp.toLocaleString("en-US"));
    setHoursPerDay(preset.hours);
  };

  // Calculate milestones (25%, 50%, 75% of the XP gap)
  const getMilestones = () => {
    if (remainingXP <= 0) return [];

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
      const date = moment().add(days, "days").format("MMM DD, YYYY");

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
      <div className="mx-auto w-full min-h-[85vh] flex flex-col gap-10 container px-4 sm:px-8 py-6">
        {/* Breadcrumb */}
        <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
          <Link href="/" className="text-sage hover:underline">
            Home
          </Link>
          <span>›</span>
          <Link href="/tools" className="text-sage hover:underline">
            Arsenal TibiaRise
          </Link>
          <span>›</span>
          <span>{t("title")}</span>
        </div>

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
                <Target className="h-5 w-5 text-sage" /> {t("form.panelTitle")}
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
                      onFocus={selectOnFocus}
                      onBlur={commitCurrentLevel}
                      onKeyDown={(e) =>
                        e.key === "Enter" && commitCurrentLevel()
                      }
                      className="h-11 sm:h-8 w-24 sm:w-20 bg-paper border border-border text-right font-medium font-mono text-base sm:text-sm rounded-md px-2 py-1 text-ink focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("form.currentLevel.hint")}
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
                      onFocus={selectOnFocus}
                      onBlur={commitGoalLevel}
                      onKeyDown={(e) => e.key === "Enter" && commitGoalLevel()}
                      className="h-11 sm:h-8 w-24 sm:w-20 bg-paper border border-border text-right font-medium font-mono text-base sm:text-sm rounded-md px-2 py-1 text-ink-2 focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("form.goalLevel.hint")}
                </p>
              </div>

              {/* Hunt Performance Presets */}
              <div className="space-y-3">
                <Label className="text-xs font-medium uppercase tracking-wider text-ink-3">
                  {t("form.performance")}
                </Label>
                <div className="grid grid-cols-4 gap-2">
                  {XP_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`text-[11px] font-medium py-2 px-1 rounded-md border transition-all ${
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
                          raw ? Number(raw).toLocaleString("en-US") : "",
                        );
                      }}
                      onFocus={selectOnFocus}
                      onBlur={commitDailyXp}
                      onKeyDown={(e) => e.key === "Enter" && commitDailyXp()}
                      className="h-11 sm:h-8 w-36 sm:w-32 bg-paper border border-border text-right font-medium font-mono text-base sm:text-sm rounded-md px-2 py-1 text-sage focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">XP</span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("form.dailyExperience.hint")}
                </p>
              </div>

              {/* Hours per Day */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label
                    htmlFor="hours-per-day"
                    className="text-xs font-medium uppercase tracking-wider text-ink-3"
                  >
                    {t("form.hoursPerDay.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="hours-per-day"
                      type="number"
                      min={1}
                      max={24}
                      value={hoursPerDay}
                      onFocus={selectOnFocus}
                      onChange={(e) =>
                        setHoursPerDay(
                          Math.max(1, Math.min(24, Number(e.target.value))),
                        )
                      }
                      className="h-11 sm:h-8 w-24 sm:w-20 bg-paper border border-border text-right font-medium font-mono text-base sm:text-sm rounded-md px-2 py-1 text-ink-2 focus:ring-1 focus:ring-ring focus:outline-none"
                    />
                    <span className="text-xs font-medium text-ink-3">
                      h/day
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-ink-3 font-mono text-right">
                  {t("form.hoursPerDay.hint")}
                </p>
              </div>

              <Button
                onClick={handleCalculate}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-3 text-sm font-medium text-paper hover:opacity-90 active:scale-[0.98] transition-all border-none"
              >
                {showResultPulse ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                <span aria-live="polite">
                  {showResultPulse
                    ? t("form.submit.done")
                    : t("form.submit.label")}
                </span>
              </Button>
            </Card>
          </div>

          {/* Results Bento Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Main Result Card */}
            <div
              ref={resultRef}
              className={cn(
                "relative overflow-hidden rounded-md transition-shadow duration-500",
                showResultPulse &&
                  "ring-2 ring-sage ring-offset-2 ring-offset-paper",
              )}
            >
              <Card
                key={simulationRun}
                radius="md"
                padding="lg"
                className={cn(
                  "w-full text-center space-y-6 relative overflow-hidden",
                  simulationRun > 0 &&
                    "animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none",
                )}
              >
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-ink-3">
                    {t("result.timelineLabel")}
                  </span>
                  <div className="text-5xl font-medium text-ink font-mono tabular-nums">
                    {t("result.days", { count: remainingDays })}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 bg-paper-3 border border-border py-3 px-4 rounded-md w-fit mx-auto">
                  <Calendar className="h-4 w-4 text-sage" />
                  <span className="text-sm font-medium text-sage">
                    {moment()
                      .add(remainingDays, "days")
                      .format("DD / MM / YYYY")}
                  </span>
                </div>

                <div className="border-t border-border pt-4 text-xs text-ink-3 leading-relaxed text-left">
                  {t.rich("result.summary", {
                    xp: formatNumberToLocale(dailyExperience),
                    current: currentLevel,
                    goal: goalLevel,
                    highlight: (chunks) => (
                      <span className="text-sage font-medium">{chunks}</span>
                    ),
                    level: (chunks) => (
                      <span className="text-ink font-medium">{chunks}</span>
                    ),
                  })}
                </div>
              </Card>
            </div>

            {/* Experience Ledger Grid */}
            <div
              key={simulationRun}
              className={cn(
                "grid grid-cols-2 gap-4",
                simulationRun > 0 &&
                  "animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none",
              )}
            >
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("result.remainingXp")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {formatNumberToLocale(remainingXP)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("result.totalGoalXp")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {formatNumberToLocale(goalXP)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider font-mono">
                  {t("result.xpPerHour")}
                </div>
                <div className="text-base font-medium text-sage font-mono mt-1">
                  {formatNumberToLocale(xpPerHour)}
                </div>
              </div>
              <div className="p-4 rounded-md border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider">
                  {t("result.weeksRequired")}
                </div>
                <div className="text-base font-medium text-ink font-mono mt-1">
                  {dailyExperience > 0 ? (remainingDays / 7).toFixed(1) : "∞"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Milestone Progression Timeline */}
        {milestones.length > 0 && (
          <div className="space-y-6 mt-4">
            <h3 className="text-xl font-medium tracking-tight text-ink flex items-center gap-2 border-b border-border pb-3">
              <TrendingUp className="h-5 w-5 text-sage" />
              {t("result.milestonesTitle")}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {milestones.map((milestone) => (
                <div
                  key={milestone.percent}
                  className="p-5 rounded-md border border-border bg-paper-3 relative overflow-hidden"
                >
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-paper-2 border border-border text-[10px] font-medium text-sage uppercase">
                      <Award className="h-3 w-3" /> {t("result.milestone")}
                    </div>

                    <div>
                      <div className="text-[10px] font-medium text-ink-3 uppercase">
                        {t("result.targetLevel")}
                      </div>
                      <div className="text-2xl font-medium text-ink font-mono mt-0.5">
                        Lvl {milestone.level}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-border pt-3">
                      <div>
                        <div className="text-[9px] font-medium text-ink-3 uppercase">
                          {t("result.daysRemaining")}
                        </div>
                        <div className="text-xs font-medium text-sage font-mono mt-0.5">
                          {t("result.days", { count: milestone.days })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] font-medium text-ink-3 uppercase">
                          {t("result.date")}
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
