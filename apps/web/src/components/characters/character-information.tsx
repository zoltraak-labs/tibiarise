"use client";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Link } from "@/i18n/routing";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { VerifiedIcon, Flame, Zap, Shield, CalendarCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "../ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { Goal } from "./goal";

const RadialDial = ({
  percentage,
  value,
  label,
  strokeColor = "#818CF8",
  icon,
}: {
  percentage: number;
  value: string | number;
  label: string;
  strokeColor?: string;
  icon?: React.ReactNode;
}) => {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference -
    (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center p-4 glass-premium rounded-3xl border border-border/40 dark:border-white/5 bg-muted/20 dark:bg-white/[0.01] hover:bg-muted/40 dark:hover:bg-white/[0.03] transition-all duration-300 w-full hover:-translate-y-1">
      <div className="relative w-24 h-24 flex items-center justify-center">
        {/* Background Circle */}
        <svg className="w-full h-full absolute transform -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={radius}
            className="fill-none stroke-black/5 dark:stroke-white/5"
            strokeWidth="7"
          />
          {/* Progress Circle */}
          <circle
            cx="48"
            cy="48"
            r={radius}
            className="fill-none transition-all duration-700 ease-out"
            strokeWidth="7"
            stroke={strokeColor}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        {/* Inner Content */}
        <div className="flex flex-col items-center justify-center text-center z-10">
          <span className="text-base font-black font-mono text-foreground leading-none">
            {value}
          </span>
          <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-1 flex items-center gap-0.5">
            {icon}
          </span>
        </div>
      </div>
      <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mt-3 text-center">
        {label}
      </span>
    </div>
  );
};

const getVocationIcon = (vocation?: string | null) => {
  if (!vocation) return "/assets/vocations/vocations_knight.png";
  const lower = vocation.toLowerCase();
  if (lower.includes("knight")) return "/assets/vocations/vocations_knight.png";
  if (lower.includes("paladin")) return "/assets/vocations/vocations_paladin.png";
  if (lower.includes("sorcerer")) return "/assets/vocations/vocations_sorcerer.png";
  if (lower.includes("druid")) return "/assets/vocations/vocations_druid.png";
  return "/assets/vocations/vocations_knight.png";
};

export const CharacterInformation = () => {
  const t = useTranslations("CharacterPage");
  const { data, isLoading } = useGetCharacterData();
  const totalExperience = data?.experienceTable?.[0]?.totalExperience ?? 0;
  const streak = data?.character.streak || 0;

  if (isLoading) {
    return (
      <Card className="overflow-hidden glass-premium rounded-3xl">
        <CardHeader className="flex flex-row items-center gap-4 pb-8">
          <div className="w-full space-y-3">
            <div className="flex justify-between items-center">
              <Skeleton className="h-9 w-48 rounded-xl bg-white/10" />
              <Skeleton className="h-6 w-20 rounded-full bg-white/10" />
            </div>
            <Skeleton className="h-6 w-72 rounded bg-white/10" />
          </div>
        </CardHeader>
        <CardContent className="grid gap-8">
          <div className="flex flex-col md:flex-row md:justify-between gap-6 p-6 glass-premium rounded-2xl">
            <div className="grid gap-2">
              <Skeleton className="h-4 w-12 rounded bg-white/10" />
              <Skeleton className="h-10 w-20 rounded-lg bg-white/10" />
            </div>
            <div className="grid gap-2 md:text-right">
              <Skeleton className="h-4 w-20 rounded md:ml-auto bg-white/10" />
              <Skeleton className="h-8 w-40 rounded-lg bg-white/10" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-28 rounded-2xl bg-white/10" />
            <Skeleton className="h-28 rounded-2xl bg-white/10" />
            <Skeleton className="h-28 rounded-2xl bg-white/10" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const streakPct = streak >= 30 ? 100 : (streak / 30) * 100;

  const todayXp = data?.experienceTable?.[0]?.experience ?? 0;
  const bestXpEver = data?.bestDayEver?.xp ?? 0;
  const todayPct =
    bestXpEver > 0 ? Math.min(100, (todayXp / bestXpEver) * 100) : 0;
  const compactXP = (n: number) => {
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
    return String(n);
  };

  const totalDays = data?.pagination?.total ?? 0;
  const daysPct = Math.min(100, (totalDays / 365) * 100);

  const currentLvl = Number(data!.character.level) || 1;
  const hpAndMana = (() => {
    const lvl = Math.max(1, currentLvl);
    const lower = (data?.character.vocation || "").toLowerCase();
    if (lower.includes("knight")) {
      return {
        hp: 185 + (lvl - 8) * 15,
        mana: 90 + (lvl - 8) * 5,
      };
    } else if (lower.includes("paladin")) {
      return {
        hp: 150 + (lvl - 8) * 10,
        mana: 150 + (lvl - 8) * 15,
      };
    } else if (lower.includes("sorcerer") || lower.includes("druid")) {
      return {
        hp: 130 + (lvl - 8) * 5,
        mana: 210 + (lvl - 8) * 30,
      };
    } else {
      return {
        hp: 150 + (lvl - 8) * 5,
        mana: 110 + (lvl - 8) * 5,
      };
    }
  })();

  const share = {
    lower: Math.ceil(currentLvl / 1.5),
    upper: Math.floor(currentLvl * 1.5),
  };

  return (
    <Card className="overflow-hidden glass-premium rounded-3xl relative group">
      {/* Decorative fankit ornate overlay in the top right */}
      <div 
        className="absolute top-0 right-0 w-28 h-28 opacity-20 dark:opacity-40 pointer-events-none bg-contain bg-no-repeat bg-right-top"
        style={{ backgroundImage: `url('/assets/borders/Panel_ornate.png')` }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#818CF8]/5 to-[#A78BFA]/5 opacity-50 pointer-events-none" />

      <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center gap-5 relative z-10 pb-6">
        {/* Large high-contrast fankit vocation portrait */}
        <div className="w-18 h-18 shrink-0 rounded-2xl bg-black/20 dark:bg-white/5 border border-white/10 flex items-center justify-center p-2 shadow-premium group-hover:border-primary/45 transition-all duration-300">
          <img
            src={getVocationIcon(data?.character.vocation)}
            alt={data?.character.vocation ?? "Vocation"}
            className="w-full h-full object-contain filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.4)]"
          />
        </div>

        <div className="w-full">
          <div className="flex gap-2 flex-col-reverse md:flex-row justify-between items-start md:items-center">
            <CardTitle className="flex gap-3 items-center mb-2">
              <span className="text-3xl font-heading font-black text-foreground drop-shadow-[0_0_12px_rgba(255,255,255,0.1)]">
                {data?.character.name}
              </span>
              {data?.character.isVerified && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <VerifiedIcon className="text-[#818CF8] w-6 h-6 animate-pulse" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-black/95 border-white/10 text-white font-bold">
                      {t("verifiedAt", {
                        date: new Date(
                          data?.character.verifiedAt!,
                        ).toLocaleDateString(),
                      })}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </CardTitle>
            {data?.experienceTable && data.experienceTable.length > 0 && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Badge className="w-fit text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 cursor-default shadow-none transition-colors rounded-xl px-3 py-1 gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20 animate-pulse" />
                      <span>
                        {streak} {t("streak.label")}
                      </span>
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent className="bg-black/95 border-white/10 text-white">
                    {t.rich("streak.description", {
                      days: streak,
                    })}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <CardDescription className="text-base font-semibold text-muted-foreground/90 mt-1">
            {t.rich("description", {
              vocation: data?.character.vocation ?? "",
              world: data?.character.world ?? "",
            })}
          </CardDescription>
          {data?.character.guild.name && (
            <Link
              className="text-xs font-black uppercase tracking-wider text-[#818CF8] hover:text-[#818CF8]/80 mt-2 inline-flex items-center gap-1.5 transition-colors bg-[#818CF8]/10 border border-[#818CF8]/20 px-3 py-1 rounded-xl"
              target="_blank"
              href={`https://www.tibia.com/community/?subtopic=guilds&page=view&GuildName=${data?.character.guild.name}`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{`${data?.character.guild.name} • ${data?.character.guild.rank}`}</span>
            </Link>
          )}
        </div>
      </CardHeader>

      <CardContent className="grid gap-6 relative z-10">
        {/* Level & XP block */}
        <div className="flex flex-col md:flex-row md:justify-between gap-6 p-6 glass-premium rounded-2xl">
          <div className="grid gap-1">
            <div className="text-xs font-black text-muted-foreground uppercase tracking-wider">
              Level
            </div>
            <div className="text-4xl md:text-5xl font-black text-foreground">
              {data?.character.level}
            </div>
          </div>
          <div className="grid gap-1 md:text-right">
            <div className="text-xs font-black text-muted-foreground uppercase tracking-wider">
              Experience
            </div>
            <div className="text-2xl md:text-3xl font-black font-mono text-[#818CF8] drop-shadow-[0_0_12px_rgba(129,140,248,0.25)]">
              {formatNumberToLocale(totalExperience!)}
            </div>
          </div>
        </div>
        {/* Estimated Health & Mana HUD Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-black/10 border border-white/5 relative z-10">
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-foreground">
              <span className="flex items-center gap-1"><span className="text-red-500 font-black">♥</span> Health</span>
              <span className="font-mono text-[10px]">{formatNumberToLocale(hpAndMana.hp)} / {formatNumberToLocale(hpAndMana.hp)}</span>
            </div>
            <div className="h-6 w-full bg-black/40 rounded-lg overflow-hidden border border-red-500/20 p-0.5 relative">
              <div 
                className="h-full bg-gradient-to-r from-red-600 to-red-500 rounded-md shadow-[inset_0_2px_4px_rgba(255,255,255,0.25)] transition-all duration-300"
                style={{ width: "100%" }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-foreground">
              <span className="flex items-center gap-1"><span className="text-blue-500 font-black">♦</span> Mana</span>
              <span className="font-mono text-[10px]">{formatNumberToLocale(hpAndMana.mana)} / {formatNumberToLocale(hpAndMana.mana)}</span>
            </div>
            <div className="h-6 w-full bg-black/40 rounded-lg overflow-hidden border border-blue-500/20 p-0.5 relative">
              <div 
                className="h-full bg-gradient-to-r from-blue-600 to-blue-500 rounded-md shadow-[inset_0_2px_4px_rgba(255,255,255,0.25)] transition-all duration-300"
                style={{ width: "100%" }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Circular SVG Radial Dials */}
        <div className="grid grid-cols-3 gap-4">
          <RadialDial
            percentage={todayPct}
            value={todayXp > 0 ? compactXP(todayXp) : "—"}
            label="Last Track"
            strokeColor="#34D399"
            icon={<Zap className="w-3 h-3 text-emerald-400" />}
          />
          <RadialDial
            percentage={streakPct}
            value={streak}
            label="Streak Milestones"
            strokeColor="#F59E0B"
            icon={
              <Flame className="w-3 h-3 text-amber-500 fill-amber-500/20" />
            }
          />
          <RadialDial
            percentage={daysPct}
            value={totalDays}
            label="Days Tracked"
            strokeColor="#A78BFA"
            icon={<CalendarCheck className="w-3 h-3 text-[#A78BFA]" />}
          />
        </div>

        {/* Share range info */}
        <span className="text-xs font-medium px-2 text-muted-foreground/80 leading-relaxed">
          {t.rich("shareInfo", {
            lower: (chunks) => (
              <span className="text-foreground font-mono font-bold bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded border border-border/50 dark:border-white/5">
                {chunks}
              </span>
            ),
            upper: (chunks) => (
              <span className="text-foreground font-mono font-bold bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded border border-border/50 dark:border-white/5">
                {chunks}
              </span>
            ),
            min: share.lower,
            max: share.upper,
          })}
        </span>

        {/* Goal cta */}
        {data?.experienceTable && data.experienceTable.length > 0 && (
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 p-5 rounded-2xl glass-premium">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t("goal.cta.description")}
            </span>
            <div className="flex-1 w-full md:w-auto flex justify-end">
              <Goal experienceTable={data!.experienceTable} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
