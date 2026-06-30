"use client";

import { Link } from "@/i18n/routing";
import { ArrowRight, Calculator, Crown, Users } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@tibiarise/ui";

interface BentoGridProps {
  stats: {
    topGainers: {
      id: string;
      characterName: string;
      value: number;
      level: number;
    }[];
    topLevel: {
      characterName: string;
      level: number;
      vocation: string;
    } | null;
    totalCharacters: number;
  };
}

export function BentoGrid({ stats }: BentoGridProps) {
  const t = useTranslations("Homepage.Bento");
  const locale = useLocale();

  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-[14px]">
      {/* Main Large Card - Rising Stars */}
      <Card
        radius="md"
        padding="md"
        className="col-span-1 sm:col-span-2 md:col-span-4 md:row-span-2 flex flex-col justify-between min-h-[280px]"
      >
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sage font-medium mb-2">
            {t("risingStars.title")}
          </div>
          <p className="text-[13px] text-muted-foreground">
            {t("risingStars.subtitle")}
          </p>
        </div>

        <div className="flex flex-col gap-2 mt-5">
          {stats.topGainers.length > 0 ? (
            stats.topGainers.map((char, i) => (
              <div
                key={char.id}
                className="flex items-center justify-between bg-muted/30 border border-border/50 rounded-[var(--radius-sm)] px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] font-medium ${
                      i === 0
                        ? "bg-sage text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <span className="block text-[13px] font-medium text-foreground">
                      {char.characterName}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      lv. {char.level}
                    </span>
                  </div>
                </div>
                <div className="font-mono text-[12px] font-medium text-sage tabular-nums">
                  +{char.value.toLocaleString(locale)}
                </div>
              </div>
            ))
          ) : (
            <div className="p-4 text-[12px] text-muted-foreground border border-dashed border-border/50 rounded-[var(--radius-sm)] text-center">
              —
            </div>
          )}

          <Link
            href="/world"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-sage hover:underline mt-1 group/link"
          >
            {t("risingStars.cta")}
            <ArrowRight className="w-3.5 h-3.5 group-hover/link:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </Card>

      {/* Top Level Card */}
      <Card
        radius="md"
        padding="md"
        className="col-span-1 sm:col-span-1 md:col-span-2 md:row-span-2 flex flex-col justify-between min-h-[240px]"
      >
        <div>
          <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-sage-light border border-sage-mid/40 flex items-center justify-center text-sage mb-4">
            <Crown className="w-4.5 h-4.5" />
          </div>
          <div className="text-[13px] font-medium text-foreground mb-1">
            {t("topLevel.title")}
          </div>
          <p className="text-[12px] text-muted-foreground leading-snug">
            {t("topLevel.subtitle")}
          </p>
        </div>

        <div className="pt-4 border-t border-border/50 mt-4">
          {stats.topLevel ? (
            <div>
              <div className="font-mono text-[42px] font-light tracking-[-0.04em] text-sage leading-none">
                {stats.topLevel.level}
              </div>
              <div className="mt-2">
                <p className="text-[13px] font-medium text-foreground">
                  {stats.topLevel.characterName}
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-sage mt-0.5">
                  {stats.topLevel.vocation}
                </p>
              </div>
            </div>
          ) : (
            <div className="font-mono text-[24px] text-muted-foreground/30">
              —
            </div>
          )}
        </div>
      </Card>

      {/* Community Card */}
      <Card
        radius="md"
        padding="md"
        className="col-span-1 sm:col-span-1 md:col-span-3 flex flex-col justify-between min-h-[9rem]"
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[13px] font-medium text-foreground mb-1">
              {t("community.title")}
            </div>
            <div className="font-mono text-[36px] font-light tracking-[-0.04em] text-foreground leading-none">
              {stats.totalCharacters.toLocaleString(locale)}
            </div>
            <p className="text-[12px] text-muted-foreground mt-1.5 leading-snug">
              {t("community.subtitle")}
            </p>
          </div>
          <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-muted/40 flex items-center justify-center text-muted-foreground flex-shrink-0">
            <Users className="w-4.5 h-4.5" />
          </div>
        </div>
      </Card>

      {/* Loot Splitter Card */}
      <Link
        href="/tools/loot-split"
        className="col-span-1 sm:col-span-1 md:col-span-3 block group min-h-[9rem]"
      >
        <Card
          radius="md"
          padding="md"
          className="h-full flex flex-col justify-between hover:brightness-95 transition-[filter] cursor-pointer"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[13px] font-medium text-foreground mb-1 group-hover:text-sage transition-colors">
                {t("lootSplitter.title")}
              </div>
              <p className="text-[12px] text-muted-foreground leading-snug">
                {t("lootSplitter.subtitle")}
              </p>
            </div>
            <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-sage-light border border-sage-mid/40 flex items-center justify-center text-sage flex-shrink-0">
              <Calculator className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-medium text-sage mt-4 group-hover:underline">
            {t("risingStars.cta")}{" "}
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Card>
      </Link>
    </div>
  );
}
