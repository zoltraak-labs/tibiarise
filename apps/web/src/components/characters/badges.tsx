"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  Badge,
  BadgeId,
  BadgeRarity,
  calculateBadges,
} from "@/utils/calculate-badges";
import { Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

const BADGE_ICONS: Record<BadgeId, string> = {
  unstoppable: "🔥",
  dedicated: "📅",
  speed_leveler: "🚀",
  top_hunter: "🏆",
  peak_hunter: "🎯",
  legendary_hero: "👑",
  xp_millionaire: "💰",
  power_gamer: "⚡",
};

const TIER_CLASSES: Record<Badge["tier"], string> = {
  none: "badge-tier-locked",
  bronze: "badge-tier-bronze",
  silver: "badge-tier-silver",
  gold: "badge-tier-gold",
  platinum: "badge-tier-platinum",
  diamond: "badge-tier-diamond",
};

const RARITY_COLORS: Record<Badge["rarity"], string> = {
  common: "text-muted-foreground",
  rare: "text-blue-500 font-semibold dark:text-blue-400",
  epic: "text-purple-500 font-semibold dark:text-purple-400",
  legendary: "text-amber-500 font-bold dark:text-amber-400",
};

const BADGE_INFO_MODAL = [
  {
    id: "unstoppable" as BadgeId,
    rarity: "epic" as BadgeRarity,
    icon: "🔥",
    thresholds: ["7 dias", "30 dias", "90 dias", "180 dias", "365 dias"],
  },
  {
    id: "dedicated" as BadgeId,
    rarity: "common" as BadgeRarity,
    icon: "📅",
    thresholds: ["15 dias", "45 dias", "120 dias", "300 dias", "730 dias"],
  },
  {
    id: "speed_leveler" as BadgeId,
    rarity: "rare" as BadgeRarity,
    icon: "🚀",
    thresholds: ["1 lvl", "2 lvls", "3 lvls", "5 lvls", "8 lvls"],
  },
  {
    id: "top_hunter" as BadgeId,
    rarity: "epic" as BadgeRarity,
    icon: "🏆",
    thresholds: ["2x média", "4x média", "8x média", "15x média", "30x média"],
  },
  {
    id: "peak_hunter" as BadgeId,
    rarity: "rare" as BadgeRarity,
    icon: "🎯",
    thresholds: ["5kk", "20kk", "50kk", "100kk", "250kk"],
  },
  {
    id: "legendary_hero" as BadgeId,
    rarity: "legendary" as BadgeRarity,
    icon: "👑",
    thresholds: ["Lvl 100", "Lvl 300", "Lvl 600", "Lvl 1000", "Lvl 2000"],
  },
  {
    id: "xp_millionaire" as BadgeId,
    rarity: "rare" as BadgeRarity,
    icon: "💰",
    thresholds: ["25kk", "100kk", "250kk", "500kk", "1.5kkk"],
  },
  {
    id: "power_gamer" as BadgeId,
    rarity: "epic" as BadgeRarity,
    icon: "⚡",
    thresholds: ["10kk", "40kk", "100kk", "200kk", "600kk"],
  },
];

function BadgeItem({ badge }: { badge: Badge }) {
  const t = useTranslations("Badges");
  const locale = useLocale();
  const name = t(`${badge.id}.name`);

  // Format current/threshold nicely (large numbers like XP as shortened text)
  const formatValue = (val: number) => {
    if (val >= 1000000000) {
      return `${(val / 1000000000).toFixed(1)}kkk`;
    }
    if (val >= 1000000) {
      return `${Math.round(val / 1000000)}kk`;
    }
    return val.toLocaleString(locale);
  };

  const description = badge.unlocked
    ? t(`${badge.id}.description`)
    : t(`${badge.id}.locked`, {
        current: formatValue(badge.current),
        threshold: formatValue(badge.threshold),
      });

  const tierText = t(`tier.${badge.tier}`);
  const rarityText = t(`rarity.${badge.rarity}`);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={cn(
            "flex flex-col items-center gap-1.5 p-3 rounded-xl cursor-default select-none w-32 shrink-0 snap-start transition-all duration-300",
            TIER_CLASSES[badge.tier],
          )}
        >
          <span className="text-3xl">{BADGE_ICONS[badge.id]}</span>
          <span className="text-[10px] font-bold tracking-wide uppercase opacity-75">
            {badge.unlocked ? tierText : t("tier.none")}
          </span>
          <span className="text-xs font-semibold text-center leading-tight line-clamp-1 w-full">
            {name}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent className="p-3 max-w-100 bg-card border-2 border-border">
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center gap-4 text-xs">
            <span className="font-bold block">{name}</span>
            <span
              className={cn(
                "text-[10px] uppercase font-bold tracking-wider block",
                RARITY_COLORS[badge.rarity],
              )}
            >
              {rarityText}
            </span>
          </div>

          <div className="text-[10px] text-muted-foreground font-semibold">
            {badge.unlocked ? `${t("tier.none")}: ${tierText}` : t("tier.none")}
          </div>

          <p className="text-xs mt-1 text-foreground leading-normal">
            {description}
          </p>

          {/* Custom progress bar in tooltip */}
          {!badge.unlocked || badge.tier !== "diamond" ? (
            <div className="mt-2.5 flex flex-col gap-1 w-full">
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Progresso</span>
                <span>{Math.round(badge.progress * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden border border-border/20">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    badge.tier === "none"
                      ? "bg-muted-foreground/60"
                      : "bg-primary",
                  )}
                  style={{ width: `${badge.progress * 100}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function Badges() {
  const { data } = useGetCharacterData();
  const t = useTranslations("CharacterPage");
  const tBadges = useTranslations("Badges");

  if (!data) return null;

  const badges = calculateBadges(data);
  const unlocked = badges.filter((b: Badge) => b.unlocked);
  const locked = badges.filter((b: Badge) => !b.unlocked);

  // Sort unlocked by tier strength (diamond > platinum > gold > silver > bronze)
  const tierWeights: Record<Badge["tier"], number> = {
    diamond: 5,
    platinum: 4,
    gold: 3,
    silver: 2,
    bronze: 1,
    none: 0,
  };

  unlocked.sort((a, b) => tierWeights[b.tier] - tierWeights[a.tier]);
  const sorted = [...unlocked, ...locked];

  return (
    <div className="mt-8 bg-card border-2 border-border rounded-2xl p-5">
      <div className="flex justify-between items-center mb-5">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <span>🏆</span> {t("achievements")}
        </h3>

        <Dialog>
          <DialogTrigger asChild>
            <button className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted py-1.5 px-3 rounded-full border border-border transition-all cursor-pointer">
              <Info className="h-3.5 w-3.5" />
              <span>Como Obter?</span>
            </button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <span>🏆</span> Guia de Conquistas (Com Tier Diamante 🌌)
              </DialogTitle>
              <DialogDescription>
                Descubra todas as conquistas do TibiaRise e os requisitos para
                evoluir suas molduras metálicas e cósmicas.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 mt-4">
              {BADGE_INFO_MODAL.map((info) => {
                const bName = tBadges(`${info.id}.name`);
                const bDesc = tBadges(`${info.id}.description`);

                // Calculate dynamic thresholds for Speed Leveler based on character level
                const level = Number(data.character.level || 0);
                let thresholds = info.thresholds;
                if (info.id === "speed_leveler") {
                  if (level >= 1000) {
                    thresholds = [
                      "1 lvl",
                      "2 lvls",
                      "3 lvls",
                      "4 lvls",
                      "5 lvls",
                    ];
                  } else if (level >= 600) {
                    thresholds = [
                      "1 lvl",
                      "2 lvls",
                      "4 lvls",
                      "6 lvls",
                      "10 lvls",
                    ];
                  } else if (level >= 300) {
                    thresholds = [
                      "2 lvls",
                      "4 lvls",
                      "8 lvls",
                      "12 lvls",
                      "18 lvls",
                    ];
                  } else if (level >= 100) {
                    thresholds = [
                      "3 lvls",
                      "6 lvls",
                      "12 lvls",
                      "20 lvls",
                      "30 lvls",
                    ];
                  } else {
                    thresholds = [
                      "5 lvls",
                      "10 lvls",
                      "20 lvls",
                      "35 lvls",
                      "50 lvls",
                    ];
                  }
                }

                return (
                  <div
                    key={info.id}
                    className="p-4 bg-muted/30 border border-border rounded-2xl flex flex-col gap-3"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{info.icon}</span>
                        <span className="font-bold text-sm">{bName}</span>
                      </div>
                      <span
                        className={cn(
                          "text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-card border border-border/60",
                          RARITY_COLORS[info.rarity],
                        )}
                      >
                        {tBadges(`rarity.${info.rarity}`)}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground">{bDesc}</p>

                    <div className="grid grid-cols-5 gap-2 mt-1">
                      <div className="flex flex-col items-center p-2 rounded-xl bg-amber-700/5 border border-amber-700/10 text-center">
                        <span className="text-[9px] font-bold text-amber-700 dark:text-amber-600 uppercase leading-none">
                          Bronze 🥉
                        </span>
                        <span className="text-[11px] font-semibold mt-1 leading-none">
                          {thresholds[0]}
                        </span>
                      </div>
                      <div className="flex flex-col items-center p-2 rounded-xl bg-slate-400/5 border border-slate-400/10 text-center">
                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-300 uppercase leading-none">
                          Prata 🥈
                        </span>
                        <span className="text-[11px] font-semibold mt-1 leading-none">
                          {thresholds[1]}
                        </span>
                      </div>
                      <div className="flex flex-col items-center p-2 rounded-xl bg-yellow-500/5 border border-yellow-500/10 text-center">
                        <span className="text-[9px] font-bold text-yellow-600 dark:text-yellow-500 uppercase leading-none">
                          Ouro 🥇
                        </span>
                        <span className="text-[11px] font-semibold mt-1 leading-none">
                          {thresholds[2]}
                        </span>
                      </div>
                      <div className="flex flex-col items-center p-2 rounded-xl bg-cyan-500/5 border border-cyan-500/10 text-center">
                        <span className="text-[9px] font-bold text-cyan-600 dark:text-cyan-500 uppercase leading-none">
                          Platina 💎
                        </span>
                        <span className="text-[11px] font-semibold mt-1 leading-none">
                          {thresholds[3]}
                        </span>
                      </div>
                      <div className="flex flex-col items-center p-2 rounded-xl bg-purple-500/5 border border-purple-500/25 text-center shadow-xs">
                        <span className="text-[9px] font-bold text-purple-600 dark:text-purple-400 uppercase leading-none">
                          Diamante 🌌
                        </span>
                        <span className="text-[11px] font-bold mt-1 text-purple-500 dark:text-purple-300 leading-none">
                          {thresholds[4]}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <TooltipProvider>
        <div className="flex flex-nowrap md:flex-wrap gap-4 justify-start overflow-x-auto md:overflow-x-visible pb-4 md:pb-0 snap-x snap-mandatory scrollbar-none -mx-5 px-5 md:mx-0 md:px-0">
          {sorted.map((badge) => (
            <BadgeItem key={badge.id} badge={badge} />
          ))}
        </div>
      </TooltipProvider>
    </div>
  );
}
