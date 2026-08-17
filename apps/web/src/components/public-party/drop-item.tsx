"use client";

import {
  TooltipContent,
  TooltipTrigger,
  Tooltip as UITooltip,
} from "@tibiarise/ui";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { DropSummary } from "@/domains/public-party";
import { formatDate } from "./format";

const MINOR_WORDS = ["of", "the", "and", "in", "on", "at", "to", "for"];

function formatWikiName(name: string): string {
  return name
    .split(" ")
    .map((word, index) => {
      if (word.startsWith("(")) {
        return `(${word.charAt(1).toUpperCase()}${word.slice(2)}`;
      }
      const lowerWord = word.toLowerCase();
      if (index !== 0 && MINOR_WORDS.includes(lowerWord)) return lowerWord;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("_")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
}

export function DropItem({ drop }: { drop: DropSummary }) {
  const t = useTranslations("PublicParty");
  const locale = useLocale();

  const imageUrl = drop.itemId
    ? `https://static.tibia.com/images/charactertrade/objects/${drop.itemId}.gif`
    : `https://tibia.fandom.com/wiki/Special:FilePath/${formatWikiName(drop.itemName)}.gif`;

  const [resolvedImageUrl, setResolvedImageUrl] = useState(imageUrl);
  const [fallbackTried, setFallbackTried] = useState(false);
  const [showBrokenStyle, setShowBrokenStyle] = useState(false);

  useEffect(() => {
    setResolvedImageUrl(imageUrl);
    setFallbackTried(false);
    setShowBrokenStyle(false);
  }, [imageUrl]);

  return (
    <UITooltip delayDuration={0}>
      <TooltipTrigger asChild>
        <div className="aspect-square bg-paper-3 border border-border rounded-sm flex items-center justify-center relative overflow-hidden cursor-help hover:bg-paper-2 hover:border-border-strong transition-colors">
          {drop.count > 1 && (
            <div className="absolute top-1 right-1 font-mono text-[9px] font-medium bg-paper-2 text-ink-3 border border-border px-1 rounded">
              {drop.count}x
            </div>
          )}
          <div className="p-1.5">
            <Image
              src={resolvedImageUrl}
              alt={drop.itemName}
              width={32}
              height={32}
              unoptimized
              className={`w-8 h-8 object-contain ${showBrokenStyle ? "opacity-40" : ""}`}
              loading="lazy"
              onError={() => {
                if (
                  !fallbackTried &&
                  resolvedImageUrl.includes("tibia.fandom.com")
                ) {
                  setResolvedImageUrl(
                    `https://www.tibiawiki.com.br/wiki/Special:FilePath/${formatWikiName(drop.itemName)}.gif`,
                  );
                  setFallbackTried(true);
                  return;
                }
                setResolvedImageUrl(
                  "https://static.tibia.com/images/charactertrade/objects/0.gif",
                );
                setShowBrokenStyle(true);
              }}
            />
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs p-3 max-w-[200px]">
        <p className="font-medium mb-1">{drop.itemName}</p>
        <div className="space-y-1 text-ink-3">
          <div className="flex items-center justify-between gap-4">
            <span>{t("drops.tooltip.date")}</span>
            <span className="text-ink">
              {formatDate(drop.droppedAt, locale)}
            </span>
          </div>
          {drop.source && (
            <div className="flex items-center justify-between gap-4">
              <span>{t("drops.tooltip.lootedFrom")}</span>
              <span className="text-ink font-medium">{drop.source}</span>
            </div>
          )}
        </div>
      </TooltipContent>
    </UITooltip>
  );
}
