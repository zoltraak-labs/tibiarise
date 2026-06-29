"use client";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { Button, Card, Input, Label } from "@tibiarise/ui";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { formatNumberToLocale } from "@/utils/format-number";
import { levelExperience } from "@/utils/level-formulae";
import moment from "moment";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { Calendar, Target, Award, Sparkles, TrendingUp, Compass, Zap } from "lucide-react";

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

  const XP_PRESETS = [
    { label: "Casual",   xp: 10000000,  hours: 4  },
    { label: "Regular",  xp: 50000000,  hours: 8  },
    { label: "Hardcore", xp: 150000000, hours: 14 },
    { label: "No-lifer", xp: 300000000, hours: 20 },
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

  const xpPerHour = hoursPerDay > 0 ? Math.round(dailyExperience / hoursPerDay) : 0;

  const commitCurrentLevel = () => {
    const parsed = parseInt(currentLevelInput, 10);
    const val = isNaN(parsed) ? currentLevel : Math.max(1, parsed);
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
    const val = isNaN(parsed) ? goalLevel : Math.max(currentLevel + 1, parsed);
    setGoalLevel(val);
    setGoalLevelInput(String(val));
  };

  const commitDailyXp = () => {
    const raw = dailyXpInput.replace(/[^0-9]/g, "");
    const parsed = parseInt(raw, 10);
    const val = isNaN(parsed) ? dailyExperience : Math.max(0, parsed);
    setDailyExperience(val);
    setDailyXpInput(val.toLocaleString("en-US"));
  };

  const handleCalculate = () => {
    commitCurrentLevel();
    commitGoalLevel();
    commitDailyXp();
  };

  const applyPreset = (preset: typeof XP_PRESETS[0]) => {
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
      const days = dailyExperience > 0 ? Math.ceil(xpGained / dailyExperience) : 0;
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
      <div className="mx-auto w-full min-h-[85vh] flex flex-col gap-10 container py-6 max-w-5xl">
        <div className="w-full">
          <SharedBreadcrumb
            items={[{ label: "Tools", href: "/tools" }, { label: t("title") }]}
            className="mb-1"
          />
        </div>

        {/* Hero Title */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium tracking-wide text-primary uppercase">
            <Compass className="h-3 w-3 animate-spin-slow" /> XP Calculator
          </div>
          <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white">
            {t("title")}
          </h2>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            {t("description")}
          </p>
        </div>

        {/* Main interactive panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Sliders Console */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 md:p-8 rounded-xl border border-border bg-card space-y-8">
              <h3 className="text-lg font-medium tracking-tight text-foreground flex items-center gap-2 border-b border-border/20 pb-3">
                <Target className="h-5 w-5 text-primary" /> Simulator Parameters
              </h3>

              {/* Current Level */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.currentLevel.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={currentLevelInput}
                      onChange={(e) => setCurrentLevelInput(e.target.value)}
                      onBlur={commitCurrentLevel}
                      onKeyDown={(e) => e.key === "Enter" && commitCurrentLevel()}
                      className="w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-lg px-2 py-1 text-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground font-mono text-right">≥ 1</p>
              </div>

              {/* Goal Level */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.goalLevel.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={goalLevelInput}
                      onChange={(e) => setGoalLevelInput(e.target.value)}
                      onBlur={commitGoalLevel}
                      onKeyDown={(e) => e.key === "Enter" && commitGoalLevel()}
                      className="w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-lg px-2 py-1 text-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">LVL</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground font-mono text-right">&gt; current level</p>
              </div>

              {/* Hunt Performance Presets */}
              <div className="space-y-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Hunt Performance
                </Label>
                <div className="grid grid-cols-4 gap-2">
                  {XP_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`text-[11px] font-semibold py-2 px-1 rounded-lg border transition-all ${
                        dailyExperience === preset.xp
                          ? "border-primary/50 bg-primary/10 text-primary"
                          : "border-border bg-paper-3 text-muted-foreground hover:border-border-strong hover:bg-paper-2"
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
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.dailyExperience.label")}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={dailyXpInput}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "");
                        setDailyXpInput(raw ? Number(raw).toLocaleString("en-US") : "");
                      }}
                      onBlur={commitDailyXp}
                      onKeyDown={(e) => e.key === "Enter" && commitDailyXp()}
                      className="w-32 bg-paper border border-border text-right font-medium font-mono text-sm rounded-lg px-2 py-1 text-sage focus:ring-1 focus:ring-sage focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">XP</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground font-mono text-right">XP per day</p>
              </div>

              {/* Hours per Day */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Hours per Day
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={24}
                      value={hoursPerDay}
                      onChange={(e) => setHoursPerDay(Math.max(1, Math.min(24, Number(e.target.value))))}
                      className="w-20 bg-paper border border-border text-right font-medium font-mono text-sm rounded-lg px-2 py-1 text-ink-2 focus:ring-1 focus:ring-ring focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">h/day</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground font-mono text-right">hunting hours per day</p>
              </div>

              <Button
                onClick={handleCalculate}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
              >
                <Zap className="h-4 w-4" />
                Calculate
              </Button>
            </div>
          </div>

          {/* Results Bento Column */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Main Result Card */}
            <div className="relative group overflow-hidden">
              <Card 
                radius="xl"
                padding="none"
                className="w-full p-6 md:p-8 border border-border bg-card text-center space-y-6 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Sparkles className="h-16 w-16 text-ink-3/20" />
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-3">Estimated Timeline</span>
                  <div className="text-5xl font-medium text-primary font-mono tabular-nums">
                    {remainingDays} {remainingDays === 1 ? "Day" : "Days"}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 bg-paper-3 border border-border py-3 px-4 rounded-xl w-fit mx-auto">
                  <Calendar className="h-4 w-4 text-sage" />
                  <span className="text-sm font-bold text-sage">
                    {moment().add(remainingDays, "days").format("DD / MM / YYYY")}
                  </span>
                </div>

                <div className="border-t border-border/20 pt-4 text-xs text-ink-3 leading-relaxed text-left">
                  By earning <span className="text-sage font-medium">{formatNumberToLocale(dailyExperience)}</span> XP daily, you will advance from Level <span className="text-primary font-medium">{currentLevel}</span> to Level <span className="text-primary/80 font-medium">{goalLevel}</span>.
                </div>
              </Card>
            </div>

            {/* Experience Ledger Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-border bg-paper-3">
                <div className="text-[10px] font-bold text-ink-3 uppercase tracking-wider">Remaining XP</div>
                <div className="text-base font-medium text-foreground font-mono mt-1">
                  {formatNumberToLocale(remainingXP)}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-paper-3">
                <div className="text-[10px] font-bold text-ink-3 uppercase tracking-wider">Total Goal XP</div>
                <div className="text-base font-medium text-foreground font-mono mt-1">
                  {formatNumberToLocale(goalXP)}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-paper-3">
                <div className="text-[10px] font-medium text-ink-3 uppercase tracking-wider font-mono">XP per Hour</div>
                <div className="text-base font-medium text-sage-mid font-mono mt-1">
                  {formatNumberToLocale(xpPerHour)}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-border bg-paper-3">
                <div className="text-[10px] font-bold text-ink-3 uppercase tracking-wider">Weeks Required</div>
                <div className="text-base font-medium text-foreground font-mono mt-1">
                  {dailyExperience > 0 ? (remainingDays / 7).toFixed(1) : "∞"}
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Milestone Progression Timeline */}
        {milestones.length > 0 && (
          <div className="space-y-6 mt-4">
            <h3 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 border-b border-border/20 pb-3">
              <TrendingUp className="h-5 w-5 text-primary" /> Goal Progress Milestones
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {milestones.map((milestone) => (
                <div 
                  key={milestone.percent}
                  className="p-5 rounded-xl border border-border bg-paper-3 hover:border-border-strong hover:bg-paper-2 transition-all relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-3 text-5xl font-medium text-ink-4/10 font-mono pointer-events-none select-none">
                    {milestone.percent}%
                  </div>
                  
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-paper-2 border border-border text-[10px] font-bold text-primary uppercase">
                      <Award className="h-3 w-3" /> Milestone
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-muted-foreground uppercase">Target Level</div>
                      <div className="text-2xl font-medium text-foreground font-mono mt-0.5">
                        Lvl {milestone.level}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-border/20 pt-3">
                      <div>
                        <div className="text-[9px] font-bold text-muted-foreground uppercase">Days Remaining</div>
                        <div className="text-xs font-medium text-sage font-mono mt-0.5">
                          {milestone.days} {milestone.days === 1 ? "day" : "days"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] font-bold text-muted-foreground uppercase">Date</div>
                        <div className="text-xs font-extrabold text-white mt-0.5">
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

      </div>
    </HydrationBoundaryCustom>
  );
}

