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
import type { AppLocale } from "@/lib/format";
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
  const locale = useLocale() as AppLocale;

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
        <button
          type="button"
          aria-label={
            drop.count > 1 ? `${drop.itemName} · ${drop.count}x` : drop.itemName
          }
          className="relative flex aspect-square min-h-11 w-full cursor-help items-center justify-center overflow-hidden rounded-[16px] bg-paper-3 transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-brand"
        >
          {drop.count > 1 && (
            <span className="absolute right-1 top-1 rounded-full bg-paper-2 px-1.5 text-[11px] font-medium text-ink-2">
              {drop.count}x
            </span>
          )}
          <span className="p-1.5">
            <Image
              src={resolvedImageUrl}
              alt=""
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
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        className="max-w-[220px] rounded-[14px] p-3 text-[13px]"
      >
        <p className="mb-1 font-semibold">{drop.itemName}</p>
        <div className="space-y-1 text-ink-2">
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
