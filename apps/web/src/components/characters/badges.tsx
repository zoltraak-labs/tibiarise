"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { calculateBadges, Badge, BadgeId } from "@/utils/calculate-badges";
import { useTranslations } from "next-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const BADGE_ICONS: Record<BadgeId, string> = {
  unstoppable: "🔥",
  consistent: "⚡",
  speed_leveler: "🚀",
  grinder: "💀",
  dedicated: "📅",
  top_hunter: "🏆",
};

function BadgeItem({ badge }: { badge: Badge }) {
  const t = useTranslations("Badges");
  const name = t(`${badge.id}.name`);
  const description = badge.unlocked
    ? t(`${badge.id}.description`)
    : t(`${badge.id}.locked`, {
        current: badge.current,
        threshold: badge.threshold,
      });

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "flex flex-col items-center gap-1 p-3 rounded-lg border cursor-default select-none w-20",
              badge.unlocked
                ? "border-gold/50 bg-gold/10"
                : "border-muted grayscale opacity-40"
            )}
          >
            <span className="text-2xl">{BADGE_ICONS[badge.id]}</span>
            <span className="text-xs font-medium text-center leading-tight">
              {name}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-48 text-sm">{description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function Badges() {
  const { data } = useGetCharacterData();
  const t = useTranslations("CharacterPage");

  if (!data) return null;

  const badges = calculateBadges(data);
  const unlocked = badges.filter((b: Badge) => b.unlocked);
  const locked = badges.filter((b: Badge) => !b.unlocked);
  const sorted = [...unlocked, ...locked];

  return (
    <div className="mt-8">
      <h3 className="text-lg font-bold mb-4">{t("achievements")}</h3>
      <div className="flex flex-wrap gap-3">
        {sorted.map((badge) => (
          <BadgeItem key={badge.id} badge={badge} />
        ))}
      </div>
    </div>
  );
}
