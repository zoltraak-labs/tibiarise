"use client";

import { VocationAvatar } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type {
  PersonalDashboard,
  RangeData,
} from "@/models/personal-dashboard.model";
import { CHIP, Panel, PanelTitle, SECONDARY, useFormat } from "./shared";

export function Histogram({
  range,
  className,
}: {
  range: RangeData;
  className?: string;
}) {
  const t = useTranslations("Dashboard.Personal.range");
  const format = useFormat();
  const max = Math.max(1, ...range.distribution);
  const position =
    ((range.characterBar + 0.5) / Math.max(range.distribution.length, 1)) * 100;

  return (
    <div aria-hidden="true" className={cn("relative pt-9", className)}>
      <span
        className="absolute top-0 whitespace-nowrap rounded-full bg-brand px-3 py-1 text-xs font-medium text-[#0d0e10]"
        style={{
          left: `${position}%`,
          transform: `translateX(-${position}%)`,
        }}
      >
        {t("youValue", { value: format.xp(range.weeklyXp) })}
      </span>
      <div className="flex h-full min-h-[140px] items-end gap-[3px] sm:gap-[5px]">
        {range.distribution.map((count, index) => (
          <span
            key={index}
            className={cn(
              "min-h-[10px] flex-1 rounded-[5px]",
              index === range.characterBar ? "bg-brand" : "bg-paper-4",
            )}
            style={{ height: `${(count / max) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function Neighbours({
  data,
  range,
  slots,
}: {
  data: PersonalDashboard;
  range: RangeData;
  /** How far from the player's own place to list, in slots. */
  slots: (slot: number) => boolean;
}) {
  const t = useTranslations("Dashboard.Personal.range");
  const format = useFormat();
  const rows = [
    ...range.neighbours.filter((n) => slots(n.slot)),
    {
      id: data.character.id,
      name: t("you"),
      vocation: data.character.vocation,
      position: range.position as number,
      weeklyXp: range.weeklyXp,
      slot: 0,
    },
  ].sort((a, b) => a.slot - b.slot);

  return (
    <ol className="flex flex-col gap-1">
      {rows.map((row) => {
        const you = row.slot === 0;
        const gap = format.xp(Math.abs(row.weeklyXp - range.weeklyXp));
        return (
          <li
            key={row.slot}
            className={cn(
              "flex items-center gap-3 rounded-[18px] px-3 py-2.5",
              you && "bg-brand-tint text-brand-text",
            )}
          >
            <span className="w-11 shrink-0 text-[13px] tabular-nums text-ink-2">
              {format.number(row.position)}
            </span>
            <VocationAvatar vocation={row.vocation} name={row.name} size={32} />
            <span className="min-w-0 flex-1">
              {you ? (
                <span className="block text-sm font-medium">{row.name}</span>
              ) : (
                <Link
                  href={`/character/${encodeURIComponent(row.name)}`}
                  className="block truncate text-sm font-medium text-ink hover:underline"
                >
                  {row.name}
                </Link>
              )}
              {!you && (
                <span className="block text-xs text-ink-2">
                  {row.slot < 0
                    ? t("ahead", { value: gap })
                    : t("behind", { value: gap })}
                </span>
              )}
            </span>
            <span className="text-sm font-medium tabular-nums">
              {format.xp(row.weeklyXp)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function useRangeGroup(range: RangeData) {
  const t = useTranslations("Dashboard.Personal.range");
  const format = useFormat();
  return {
    // Every Tibia vocation takes a plain "s", in all three languages.
    vocation:
      range.anyVocation || !range.vocation ? t("all") : `${range.vocation}s`,
    from: format.number(range.fromLevel),
    to: format.number(range.toLevel),
  };
}

function Card({ data, range }: { data: PersonalDashboard; range: RangeData }) {
  const t = useTranslations("Dashboard.Personal.range");
  const format = useFormat();
  const group = useRangeGroup(range);
  const { position, percentile, previous, cohortSize } = range;
  const ranked = !range.insufficient && position !== null;

  return (
    <Panel aria-labelledby="range">
      <PanelTitle
        id="range"
        title={t("title")}
        subtitle={t("group", group)}
        action={
          ranked && (
            <Link
              href="/dashboard/comparison"
              className={cn(CHIP, "hidden shrink-0 sm:inline-flex")}
            >
              {t("full")}
            </Link>
          )
        }
      />
      {!ranked ? (
        <p className="mt-5 rounded-[20px] bg-paper-3 p-6 text-center text-sm text-ink-2">
          {t("insufficient")}
        </p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-10">
          <div className="flex min-w-0 flex-col">
            <p className="flex items-baseline gap-2">
              <span className="text-[44px] font-semibold leading-none tracking-[-0.02em] text-ink sm:text-[52px]">
                {percentile !== null
                  ? t("top", { percent: format.percent(percentile) })
                  : `${format.number(position)}º`}
              </span>
              {percentile === null && (
                <span className="text-ink-2">
                  {t("of", { size: format.number(cohortSize) })}
                </span>
              )}
            </p>
            <p className="mt-2 text-sm text-ink-2">
              {percentile !== null &&
                `${t("position", {
                  position: format.number(position),
                  size: format.number(cohortSize),
                })} `}
              {previous &&
                (previous.percentile !== null && percentile !== null
                  ? t("lastTop", {
                      percent: format.percent(previous.percentile),
                    })
                  : t("lastPosition", {
                      position: format.number(previous.position),
                    }))}
            </p>
            {range.widened && (
              <p className="mt-1 text-[13px] text-ink-2">
                {t(range.anyVocation ? "widenedVocation" : "widenedBand")}
              </p>
            )}
            <Histogram range={range} className="mt-4 h-[180px]" />
          </div>
          <Neighbours
            data={data}
            range={range}
            slots={(slot) => slot >= -2 && slot <= 1}
          />
          <Link
            href="/dashboard/comparison"
            className={cn(SECONDARY, "sm:hidden")}
          >
            {t("full")}
          </Link>
        </div>
      )}
    </Panel>
  );
}

export function RangeCard({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.range");
  const router = useRouter();
  if (!data.range) return null;
  if (data.range !== "error") return <Card data={data} range={data.range} />;
  return (
    <Panel aria-labelledby="range">
      <PanelTitle id="range" title={t("title")} />
      <div className="mt-5 flex flex-col items-center gap-2 rounded-[20px] bg-paper-3 p-8 text-center">
        <p className="text-base font-semibold text-ink">{t("error")}</p>
        <p className="text-sm text-ink-2">{t("errorHint")}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className={cn(CHIP, "mt-2 border border-line")}
        >
          {t("retry")}
        </button>
      </div>
    </Panel>
  );
}
