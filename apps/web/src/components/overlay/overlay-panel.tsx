"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatNumber } from "@/lib/format";

type OverlayData = {
  name: string;
  level: number;
  percentToNext: number;
  lastDayXp: number | null;
  goal: { level: number; days: number | null };
  latestAchievement: { id: string; tier: string } | null;
  personalRecord: { xp: number; date: string } | null;
  style: "glass" | "solid" | "minimal";
  color: "vocation" | "brand" | "gold" | "green";
  blocks: Partial<
    Record<
      "characterBar" | "goal" | "latestAchievement" | "personalRecord",
      boolean
    >
  >;
};

const ACCENT: Record<OverlayData["color"], string> = {
  vocation: "var(--voc, var(--brand))",
  brand: "var(--brand)",
  gold: "var(--gold-text)",
  green: "#4FD18B",
};

async function fetchOverlay(token: string): Promise<OverlayData> {
  const response = await fetch(`/api/overlay/${encodeURIComponent(token)}`);
  if (!response.ok) throw new Error("overlay");
  return response.json() as Promise<OverlayData>;
}

/** Overlay for OBS. Transparent page, polled every 5 minutes; values only change on a server save. */
export function OverlayPanel({ token }: { token: string }) {
  const t = useTranslations("Overlay");
  const locale = useLocale() as AppLocale;
  const { data } = useQuery({
    queryKey: ["overlay", token],
    queryFn: () => fetchOverlay(token),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (!data) return null;

  const surface =
    data.style === "glass"
      ? "bg-[rgba(13,14,16,0.55)] backdrop-blur-md"
      : data.style === "solid"
        ? "bg-[#0d0e10]"
        : "bg-transparent";
  const accent = ACCENT[data.color];

  return (
    <div className="flex h-screen w-screen items-end justify-start p-10 text-[#f2f2ef]">
      <div
        className={`flex w-[520px] flex-col gap-4 rounded-[28px] p-6 ${surface}`}
      >
        {data.blocks.characterBar !== false && (
          <div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[34px] font-medium leading-none">
                {data.name}
              </span>
              <span
                className="font-display text-[34px] font-medium leading-none"
                style={{ color: accent }}
              >
                {t("level", { level: formatNumber(data.level, locale) })}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[rgba(255,255,255,0.12)]">
              <div
                className="h-full rounded-full"
                style={{ width: `${data.percentToNext}%`, background: accent }}
              />
            </div>
            {data.lastDayXp !== null && (
              <div className="mt-2 font-mono text-[14px] opacity-80">
                {t("lastDay", { xp: formatNumber(data.lastDayXp, locale) })}
              </div>
            )}
          </div>
        )}

        {data.blocks.goal && (
          <div className="font-mono text-[16px]">
            {t("goal", { level: formatNumber(data.goal.level, locale) })}
            {data.goal.days !== null &&
              ` · ${t("goalDays", { days: formatNumber(data.goal.days, locale) })}`}
          </div>
        )}

        {data.blocks.latestAchievement && data.latestAchievement && (
          <div className="font-mono text-[15px] opacity-90">
            {t("achievement", {
              tier: t(`tiers.${data.latestAchievement.tier}`),
            })}
          </div>
        )}

        {data.blocks.personalRecord && data.personalRecord && (
          <div className="font-mono text-[15px] opacity-90">
            {t("record", { xp: formatNumber(data.personalRecord.xp, locale) })}
          </div>
        )}
      </div>
    </div>
  );
}
