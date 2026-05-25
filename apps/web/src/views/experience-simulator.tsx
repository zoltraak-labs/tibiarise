"use client";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { GlowCard } from "@/components/shared/glow-card";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { formatNumberToLocale } from "@/utils/format-number";
import { levelExperience } from "@/utils/level-formulae";
import moment from "moment";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { Calendar, Target, Award, Sparkles, TrendingUp, Compass } from "lucide-react";

export default function ExperienceSimulatorView() {
  const t = useTranslations("ExperienceSimulatorPage");

  const [currentLevel, setCurrentLevel] = useState<number>(300);
  const [goalLevel, setGoalLevel] = useState<number>(400);
  const [dailyExperience, setDailyExperience] = useState<number>(5000000);

  const [currentLevelInput, setCurrentLevelInput] = useState<string>("300");
  const [goalLevelInput, setGoalLevelInput] = useState<string>("400");
  const [dailyXpInput, setDailyXpInput] = useState<string>("5000000");

  const [remainingDays, setRemainingDays] = useState(0);
  const [remainingXP, setRemainingXP] = useState(0);
  const [currentXP, setCurrentXP] = useState(0);
  const [goalXP, setGoalXP] = useState(0);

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

  const commitCurrentLevel = () => {
    const parsed = parseInt(currentLevelInput, 10);
    const val = isNaN(parsed) ? currentLevel : Math.max(1, Math.min(2000, parsed));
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
    const val = isNaN(parsed) ? goalLevel : Math.max(currentLevel + 1, Math.min(2000, parsed));
    setGoalLevel(val);
    setGoalLevelInput(String(val));
  };

  const commitDailyXp = () => {
    const raw = dailyXpInput.replace(/[^0-9]/g, "");
    const parsed = parseInt(raw, 10);
    const val = isNaN(parsed) ? dailyExperience : Math.max(0, parsed);
    setDailyExperience(val);
    setDailyXpInput(String(val));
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
          <h2 className="text-3xl md:text-5xl font-black tracking-tight bg-gradient-to-r from-[#818CF8] via-white to-[#A78BFA] bg-clip-text text-transparent drop-shadow-sm">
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
            <div className="glass-premium p-6 md:p-8 rounded-3xl border border-white/10 bg-white/[0.02] shadow-2xl space-y-8">
              <h3 className="text-lg font-bold tracking-tight text-white flex items-center gap-2 border-b border-white/5 pb-3">
                <Target className="h-5 w-5 text-primary" /> Simulator Parameters
              </h3>

              {/* Slider 1: Current Level */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.currentLevel.label")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={currentLevel}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(2000, Number(e.target.value) || 0));
                        setCurrentLevel(val);
                      }}
                      className="w-20 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">LVL</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="1"
                  max="1500"
                  value={currentLevel}
                  onChange={(e) => setCurrentLevel(Number(e.target.value))}
                  className="w-full h-1.5 bg-black/40 rounded-lg appearance-none cursor-pointer accent-[#818CF8]"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>Level 1</span>
                  <span>Level 1,500</span>
                </div>
              </div>

              {/* Slider 2: Goal Level */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.goalLevel.label")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={goalLevel}
                      onChange={(e) => {
                        const val = Math.max(currentLevel + 1, Math.min(2000, Number(e.target.value) || 0));
                        setGoalLevel(val);
                      }}
                      className="w-20 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">LVL</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={currentLevel + 1}
                  max={Math.max(goalLevel + 100, 1600)}
                  value={goalLevel}
                  onChange={(e) => setGoalLevel(Number(e.target.value))}
                  className="w-full h-1.5 bg-black/40 rounded-lg appearance-none cursor-pointer accent-[#A78BFA]"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>Level {currentLevel + 1}</span>
                  <span>Level {Math.max(goalLevel + 100, 1600)}</span>
                </div>
              </div>

              {/* Slider 3: Daily XP */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("form.dailyExperience.label")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={dailyExperience}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value.replace(/[^0-9]/g, '')) || 0);
                        setDailyExperience(val);
                      }}
                      className="w-32 bg-black/40 border border-white/10 text-right font-black font-mono text-sm rounded-lg px-2 py-1 text-[#34D399] focus:ring-1 focus:ring-[#34D399] focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted-foreground">XP</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="100000"
                  max="25000000"
                  step="100000"
                  value={dailyExperience}
                  onChange={(e) => setDailyExperience(Number(e.target.value))}
                  className="w-full h-1.5 bg-black/40 rounded-lg appearance-none cursor-pointer accent-[#34D399]"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>100k XP</span>
                  <span>25M XP</span>
                </div>
              </div>
            </div>
          </div>

          {/* Results Bento Column */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Main Result Card */}
            <div className="relative group overflow-hidden">
              <div className="absolute -inset-1 bg-gradient-to-r from-success to-primary rounded-[2.1rem] blur-xl opacity-20 group-hover:opacity-30 transition duration-500" />
              
              <GlowCard 
                glowColor="rgba(52, 211, 153, 0.1)"
                className="w-full p-6 md:p-8 border border-white/10 bg-white/[0.02] backdrop-blur-md rounded-3xl text-center space-y-6 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Sparkles className="h-16 w-16 text-white" />
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">Estimated Timeline</span>
                  <div className="text-5xl font-black bg-gradient-to-r from-primary to-success bg-clip-text text-transparent font-mono drop-shadow-[0_0_15px_rgba(52,211,153,0.15)]">
                    {remainingDays} {remainingDays === 1 ? "Day" : "Days"}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 bg-black/30 border border-white/5 py-3 px-4 rounded-2xl w-fit mx-auto shadow-inner">
                  <Calendar className="h-4 w-4 text-[#34D399]" />
                  <span className="text-sm font-bold text-success">
                    {moment().add(remainingDays, "days").format("DD / MM / YYYY")}
                  </span>
                </div>

                <div className="border-t border-white/5 pt-4 text-xs text-muted-foreground leading-relaxed text-left">
                  By earning <span className="text-[#34D399] font-extrabold">{formatNumberToLocale(dailyExperience)}</span> XP daily, you will advance from Level <span className="text-[#818CF8] font-extrabold">{currentLevel}</span> to Level <span className="text-[#A78BFA] font-extrabold">{goalLevel}</span>.
                </div>
              </GlowCard>
            </div>

            {/* Experience Ledger Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="glass-premium p-4 rounded-2xl border border-white/5 bg-white/[0.01]">
                <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Remaining XP</div>
                <div className="text-base font-black text-white font-mono mt-1">
                  {formatNumberToLocale(remainingXP)}
                </div>
              </div>
              <div className="glass-premium p-4 rounded-2xl border border-white/5 bg-white/[0.01]">
                <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Goal XP</div>
                <div className="text-base font-black text-white font-mono mt-1">
                  {formatNumberToLocale(goalXP)}
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Milestone Progression Timeline */}
        {milestones.length > 0 && (
          <div className="space-y-6 mt-4">
            <h3 className="text-xl font-bold tracking-tight text-white flex items-center gap-2 border-b border-white/10 pb-3">
              <TrendingUp className="h-5 w-5 text-primary" /> Goal Progress Milestones
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {milestones.map((milestone) => (
                <div 
                  key={milestone.percent}
                  className="glass-premium p-5 rounded-2xl border border-white/5 bg-white/[0.01] hover:border-white/10 transition-all hover-lift relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-3 text-5xl font-black text-white/5 font-mono pointer-events-none select-none">
                    {milestone.percent}%
                  </div>
                  
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/5 border border-white/5 text-[10px] font-bold text-primary uppercase">
                      <Award className="h-3 w-3" /> Milestone
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-muted-foreground uppercase">Target Level</div>
                      <div className="text-2xl font-black text-white font-mono mt-0.5">
                        Lvl {milestone.level}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-white/5 pt-3">
                      <div>
                        <div className="text-[9px] font-bold text-muted-foreground uppercase">Days Remaining</div>
                        <div className="text-xs font-extrabold text-[#34D399] font-mono mt-0.5">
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

