"use client";

import {
  Calculator,
  Clock,
  Crown,
  type Icon as PhosphorIcon,
  TrendDown,
  TrendUp,
  Users,
} from "@phosphor-icons/react";
import { Card } from "@tibiarise/ui";
import { motion, useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { formatTibiaCurrency } from "@/lib/utils";

interface HomeDashboardProps {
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
    recentHunts: {
      id: string;
      characterName: string;
      huntName: string;
      profit: number;
      timeAgo: Date;
    }[];
    totalProfit: number;
    error: boolean;
  };
}

function DashCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card radius="md" padding="md" className={className}>
      {children}
    </Card>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[15px] font-medium tracking-[-0.015em] text-foreground mb-0.5">
      {children}
    </div>
  );
}

function CardSub({ children }: { children: React.ReactNode }) {
  return <div className="text-[12px] text-ink font-mono mb-4">{children}</div>;
}

function IconBox({ icon: Icon }: { icon: PhosphorIcon }) {
  return (
    <div className="w-[34px] h-[34px] rounded-md bg-muted/50 flex items-center justify-center mb-3">
      <Icon size={16} className="text-ink/60" />
    </div>
  );
}

function Initials({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="w-[26px] h-[26px] rounded-full bg-sage-light border border-sage-mid/60 flex items-center justify-center font-mono text-[9px] font-medium text-sage flex-shrink-0">
      {initials}
    </div>
  );
}

export function HomeDashboard({ stats }: HomeDashboardProps) {
  const t = useTranslations("Homepage.Bento");
  const tFeatures = useTranslations("Homepage.Features");
  const locale = useLocale();
  const shouldReduceMotion = useReducedMotion();
  const tickerItems =
    stats.recentHunts.length > 0
      ? shouldReduceMotion
        ? stats.recentHunts
        : [...stats.recentHunts, ...stats.recentHunts]
      : [];

  if (stats.error) {
    return (
      <div className="px-8 py-7">
        <DashCard>
          <div
            role="alert"
            className="flex flex-col items-center py-10 gap-3 border border-terra/30 rounded-md bg-terra/5 text-center"
          >
            <p className="text-terra font-mono text-[12px]">
              {t("errors.loadFailed")}
            </p>
          </div>
        </DashCard>
      </div>
    );
  }

  return (
    <div className="px-8 py-7 flex flex-col gap-[14px]">
      {/* Row 1: XP Highlights (2/3) + Top Level (1/3) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {/* XP Highlights */}
        <DashCard className="md:col-span-2">
          <CardTitle>{t("risingStars.title")}</CardTitle>
          <CardSub>{t("risingStars.subtitle")}</CardSub>

          <div>
            {stats.topGainers.length > 0 ? (
              stats.topGainers.map((char, i) => (
                <div
                  key={char.id}
                  className="flex items-center gap-3 py-2.5 border-b border-border/50 last:border-b-0"
                >
                  <div className="font-mono text-[11px] text-ink/50 w-4 text-center flex-shrink-0">
                    {i + 1}
                  </div>
                  <Initials name={char.characterName} />
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/character/${encodeURIComponent(char.characterName)}`}
                      className="block text-[13px] font-medium text-foreground truncate hover:underline"
                    >
                      {char.characterName}
                    </Link>
                    <div className="text-[11px] text-ink font-mono">
                      {t("risingStars.level", { level: char.level })}
                    </div>
                  </div>
                  <div className="font-mono text-[12px] font-medium text-sage bg-sage-light px-2.5 py-1 rounded-full whitespace-nowrap flex-shrink-0">
                    +{char.value.toLocaleString(locale)} xp
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-sm text-ink text-center">
                {t("risingStars.empty")}
              </div>
            )}
          </div>

          <Link
            href="/world"
            className="inline-flex min-h-11 sm:min-h-0 items-center gap-1 mt-3.5 text-[12px] font-mono text-sage hover:underline"
          >
            {t("risingStars.cta")} →
          </Link>
        </DashCard>

        {/* Top Level */}
        <DashCard>
          <IconBox icon={Crown} />
          <CardTitle>{t("topLevel.title")}</CardTitle>
          <CardSub>{t("topLevel.subtitle")}</CardSub>
          {stats.topLevel ? (
            <>
              <div className="text-[40px] font-light tracking-[-0.04em] text-foreground leading-none mt-2 mb-1">
                <strong className="font-medium">{stats.topLevel.level}</strong>
              </div>
              <div className="text-[13px] font-medium text-foreground mt-1.5">
                {stats.topLevel.characterName}
              </div>
              <div className="text-[11px] font-mono text-ink">
                {stats.topLevel.vocation}
              </div>
            </>
          ) : (
            <div className="text-ink text-lg">--</div>
          )}
        </DashCard>
      </div>

      {/* Row 2: Community + Loot Splitter + Boss Companion */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {/* Community */}
        <DashCard className="flex flex-col justify-between min-h-[130px]">
          <div className="flex items-start justify-between">
            <CardTitle>{t("community.title")}</CardTitle>
            <Users size={18} className="text-ink/40 flex-shrink-0 mt-0.5" />
          </div>
          <div>
            <div className="text-[34px] font-light tracking-[-0.04em] text-foreground leading-none my-2.5">
              <strong className="font-medium">
                {stats.totalCharacters.toLocaleString(locale)}
              </strong>
            </div>
            <div className="font-mono text-[11px] text-ink">
              {t("community.subtitle")}
            </div>
          </div>
        </DashCard>

        {/* Loot Splitter */}
        <Link href="/tools/loot-split" className="block group">
          <DashCard className="flex flex-col justify-between min-h-[130px] cursor-pointer hover:border-border transition-colors">
            <div className="flex items-start justify-between">
              <CardTitle>{t("lootSplitter.title")}</CardTitle>
              <Calculator
                size={18}
                className="text-ink/40 flex-shrink-0 mt-0.5"
              />
            </div>
            <div className="text-[13px] text-ink mt-2 leading-snug">
              {tFeatures("lootSplitter.description")}
            </div>
          </DashCard>
        </Link>

        {/* Boss Companion */}
        <Link href="/tools/boss-companion" className="block group">
          <DashCard className="flex flex-col justify-between min-h-[130px] cursor-pointer hover:border-border transition-colors">
            <div className="flex items-start justify-between">
              <CardTitle>{tFeatures("bossCompanion.title")}</CardTitle>
              <Clock size={18} className="text-ink/40 flex-shrink-0 mt-0.5" />
            </div>
            <div className="text-[13px] text-ink mt-2 leading-snug">
              {tFeatures("bossCompanion.description")}
            </div>
          </DashCard>
        </Link>
      </div>

      {/* Row 3: Market activity */}
      {tickerItems.length > 0 && (
        <DashCard>
          <div className="flex items-start justify-between mb-4">
            <div>
              <CardTitle>{t("ProfitTicker.title")}</CardTitle>
              <div className="text-[12px] font-mono text-ink">
                {t("ProfitTicker.subtitle")}
              </div>
            </div>
            <div className="font-mono text-[11px] text-ink flex-shrink-0 ml-4">
              {t("ProfitTicker.totalProfitLabel")}{" "}
              <span className="text-sage font-medium">
                {formatTibiaCurrency(stats.totalProfit)}
              </span>
            </div>
          </div>

          {/* Scrolling ticker */}
          <div className="relative overflow-hidden">
            <div
              className={
                shouldReduceMotion ? "overflow-x-auto pb-2" : "overflow-hidden"
              }
            >
              <motion.div
                className="flex gap-3 pr-3"
                animate={shouldReduceMotion ? { x: 0 } : { x: ["0%", "-50%"] }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.1 }
                    : { repeat: Infinity, ease: "linear", duration: 35 }
                }
                style={{ width: "fit-content" }}
              >
                {tickerItems.map((hunt, index) => (
                  <div
                    key={`${hunt.id}-${index}`}
                    className="flex-shrink-0 bg-muted/30 border border-border/50 rounded-md px-3.5 py-2.5 min-w-[170px]"
                  >
                    <div className="text-[12px] font-medium text-foreground truncate mb-0.5">
                      {hunt.huntName}
                    </div>
                    <div className="text-[11px] text-ink font-mono truncate mb-1.5">
                      {hunt.characterName}
                    </div>
                    <div
                      className={`font-mono text-[12px] font-medium flex items-center gap-1 ${hunt.profit >= 0 ? "text-sage" : "text-destructive"}`}
                    >
                      {hunt.profit >= 0 ? (
                        <TrendUp size={12} weight="bold" />
                      ) : (
                        <TrendDown size={12} weight="bold" />
                      )}
                      {hunt.profit > 0 ? "+" : ""}
                      {formatTibiaCurrency(hunt.profit)}
                    </div>
                    <div className="font-mono text-[10px] text-ink/50 mt-0.5">
                      {new Date(hunt.timeAgo).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                ))}
              </motion.div>
            </div>
          </div>
        </DashCard>
      )}
    </div>
  );
}
