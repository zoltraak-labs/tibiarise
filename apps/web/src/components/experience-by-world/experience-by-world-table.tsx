"use client";

import { CaretDown, Check, MagnifyingGlass } from "@phosphor-icons/react";
import {
  ActiveIndicator,
  Pending,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProfileFrame,
  Skeleton,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ByWorldFilter,
  type PlayerExperienceByWorld,
  RANKING_WORLD_COOKIE,
} from "@/models/experience-by-world.model";
import {
  setRankingParams,
  useGetExperienceByWorld,
  useRankingParams,
} from "@/queries/experience-by-world.queries";
import { useGetWorlds } from "@/queries/worlds.queries";

const VOCATIONS = ["knight", "paladin", "sorcerer", "druid", "monk"] as const;
const PERIODS = [
  ["daily", "yesterday"],
  ["weekly", "week"],
  ["monthly", "month"],
] as const;
const PLACES = ["first", "second", "third"] as const;
/** Podium plus ranks 4–50 on first paint; "show more" pages after that. */
const FIRST_PAGE = 50;
/** Grows a 34px pill to a 44px hit area without changing its look. */
const HIT_44 =
  "relative after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-['']";
const PAGE_STEP = 50;

/** Vocation chip colours: tint + text per theme (spec §1.1). */
const VOCATION_TONE: Record<string, string> = {
  knight: "bg-[#E6EEF8] text-[#2F5585] dark:bg-[#1A2230] dark:text-[#A9C1E0]",
  paladin: "bg-[#FBF1D6] text-[#8A5A08] dark:bg-[#2A2414] dark:text-[#F6D365]",
  sorcerer: "bg-[#F3E8FF] text-[#7E2FA3] dark:bg-[#2A1A3A] dark:text-[#D2AEFF]",
  druid: "bg-[#E2F6EA] text-[#167A43] dark:bg-[#15291F] dark:text-[#7FE3AC]",
  monk: "bg-[#FFEDE3] text-[#B94A14] dark:bg-[#2E1D14] dark:text-[#FFA676]",
};

const MEDAL_TONE = [
  "bg-gold-tint text-gold-text",
  "bg-[#EEF0F3] text-[#4A525E] dark:bg-[#25282D] dark:text-[#DDE2EA]",
  "bg-[#F8E8DC] text-[#8E552E] dark:bg-[#2A1C12] dark:text-[#E8AE80]",
];

const vocationKey = (vocation: string) => {
  const value = vocation.toLowerCase();
  return VOCATIONS.find((key) => value.includes(key)) ?? null;
};

function WorldCombobox({ world, period }: { world: string; period: string }) {
  const t = useTranslations("ExperienceByWorldPage");
  const { data, isLoading } = useGetWorlds();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const worlds = (data?.worlds ?? []).filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const pick = (name: string) => {
    setOpen(false);
    setQuery("");
    setRankingParams(name, period || ByWorldFilter.DAY);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          className="inline-flex h-[42px] items-center gap-2.5 rounded-full bg-paper-3 pl-[18px] pr-3.5 text-sm text-ink"
        >
          <span className="text-ink-2">{t("form.world.short")}</span>
          <span className="font-semibold">{world}</span>
          <CaretDown size={12} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 rounded-[20px] border-0 bg-paper-2 p-2 shadow-[var(--shadow-lg)]"
      >
        <label className="flex h-10 items-center gap-2 rounded-full bg-paper-3 px-3.5 text-sm">
          <MagnifyingGlass
            size={14}
            aria-hidden="true"
            className="text-ink-2"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("form.world.search")}
            placeholder={t("form.world.search")}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3"
          />
        </label>
        <ul
          aria-label={t("form.world.label")}
          className="mt-1.5 max-h-64 overflow-y-auto"
        >
          {isLoading && (
            <li className="px-3 py-2 text-sm text-ink-2">
              {t("form.world.loading")}
            </li>
          )}
          {worlds.map((name) => (
            <li key={name}>
              <button
                type="button"
                aria-current={name === world ? "true" : undefined}
                onClick={() => pick(name)}
                className="flex min-h-11 w-full items-center justify-between rounded-full px-3.5 text-left text-sm text-ink hover:bg-paper-3"
              >
                {name}
                {name === world && <Check size={14} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Filters({
  world,
  period,
  vocation,
  onVocation,
}: {
  world: string;
  period: string;
  vocation: string;
  onVocation: (value: string) => void;
}) {
  const t = useTranslations("ExperienceByWorldPage");

  return (
    <section
      aria-label={t("filtersLabel")}
      className="flex flex-wrap items-center gap-2.5 rounded-[24px] bg-paper-2 p-2.5 shadow-[var(--shadow)]"
    >
      <WorldCombobox world={world} period={period} />

      <div
        role="group"
        aria-label={t("form.filter.label")}
        className="relative flex gap-0.5 rounded-full bg-paper-3 p-1"
      >
        <ActiveIndicator className="bg-paper-2" />
        {PERIODS.map(([value, key]) => (
          <button
            key={value}
            type="button"
            aria-pressed={period === value}
            onClick={() => setRankingParams(world, value)}
            className={cn(
              "press h-[34px] rounded-full px-3.5 text-[13px]",
              HIT_44,
              period === value
                ? "font-medium text-ink"
                : "text-ink-2 hover:text-ink",
            )}
          >
            {t(`form.filter.options.${key}`)}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label={t("vocationFilter.label")}
        className="relative flex flex-[1_1_300px] flex-wrap justify-start gap-x-1.5 gap-y-2.5 md:justify-end"
      >
        <ActiveIndicator className="bg-ink" />
        {["all", ...VOCATIONS].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={vocation === option}
            onClick={() => onVocation(option)}
            className={cn(
              "press h-[34px] rounded-full px-3.5 text-[13px]",
              HIT_44,
              vocation === option
                ? "text-paper"
                : "bg-paper-3 text-ink hover:bg-border",
            )}
          >
            {t(`vocationFilter.options.${option}`)}
          </button>
        ))}
      </div>
    </section>
  );
}

function Podium({
  rows,
  locale,
}: {
  rows: PlayerExperienceByWorld[];
  locale: AppLocale;
}) {
  const t = useTranslations("ExperienceByWorldPage");
  // Visual order: 2nd, 1st, 3rd, with the leader larger and glowing gold.
  const order = [1, 0, 2].filter((index) => rows[index]);

  return (
    <section
      aria-label={t("podium.label")}
      data-reveal=""
      className="grid grid-cols-1 items-end gap-4 md:grid-cols-3"
    >
      {order.map((index) => {
        const player = rows[index];
        const first = index === 0;
        return (
          <Link
            key={player.characterId}
            href={`/character/${encodeURIComponent(player.characterName)}`}
            className={cn(
              "lift page-in flex min-w-0 flex-col items-center gap-2.5 rounded-[32px] bg-paper-2 px-6 text-center text-ink shadow-[var(--shadow)]",
              first ? "order-first py-8 md:order-none" : "pb-[26px] pt-6",
            )}
            // Leader first, then 2nd and 3rd settle in just behind it.
            style={{
              animationDelay: `${index * 70}ms`,
              ...(first
                ? {
                    background:
                      "radial-gradient(90% 70% at 50% 0%, color-mix(in srgb, var(--gold-text) 20%, transparent), transparent 70%), var(--paper-2)",
                  }
                : {}),
            }}
          >
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[13px] font-semibold",
                MEDAL_TONE[index],
              )}
            >
              <span aria-hidden="true">
                {t(`podium.${PLACES[index]}Short`)}
              </span>
              <span className="sr-only">{t(`podium.${PLACES[index]}`)}</span>
            </span>
            <ProfileFrame tier="none" size={first ? 96 : 76}>
              <VocationAvatar
                vocation={player.vocation}
                name={player.characterName}
                photoUrl={player.photoUrl}
                size="fill"
              />
            </ProfileFrame>
            <span
              className="max-w-full truncate font-display text-2xl font-semibold tracking-[-0.015em]"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {player.characterName}
            </span>
            <span className="text-[13px] text-ink-2">
              {vocationKey(player.vocation)
                ? t(`vocationFilter.options.${vocationKey(player.vocation)}`)
                : player.vocation}{" "}
              · {t("table.lvPrefix", { n: player.level })}
            </span>
            <span
              className="font-display text-[26px] font-semibold tracking-[-0.015em] text-brand-text md:text-2xl lg:text-[30px]"
              style={{
                fontVariationSettings: "'SOFT' 100, 'opsz' 144",
                fontVariantNumeric: "lining-nums",
              }}
            >
              +{formatNumber(player.experienceGained, locale)}
            </span>
          </Link>
        );
      })}
    </section>
  );
}

/** First load only: the podium and table outlines, so nothing jumps. */
function RankingSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
        {[282, 319, 282].map((height, i) => (
          <Skeleton
            key={i}
            className={cn(
              "rounded-[32px]",
              i === 1 && "order-first md:order-none",
            )}
            style={{ height }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-1 rounded-[32px] bg-paper-2 px-4 pb-5 pt-4 shadow-[var(--shadow)]">
        <Skeleton className="mb-3 ml-2.5 mt-1.5 h-5 w-56" />
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="h-[50px] w-full" />
        ))}
      </div>
    </div>
  );
}

export const ExperienceByWorldTable = () => {
  const t = useTranslations("ExperienceByWorldPage");
  const locale = useLocale() as AppLocale;
  // The filters show what was asked for right away; the rows below keep the
  // last result (dimmed) until the new one arrives.
  const params = useRankingParams();
  const { data, isLoading, isPlaceholderData } = useGetExperienceByWorld();
  const [vocation, setVocation] = useState("all");
  const [visible, setVisible] = useState(FIRST_PAGE);
  const [shownFor, setShownFor] = useState(`${params.world}|${params.period}`);
  if (shownFor !== `${params.world}|${params.period}`) {
    setShownFor(`${params.world}|${params.period}`);
    setVisible(FIRST_PAGE);
  }

  const world = params.world || data?.world || "";
  const period = params.period;
  // Titles describe the rows on screen, which lag the filters while pending.
  const shownWorld = data?.world ?? world;
  const shownPeriod = data?.period.type ?? period;

  const rows = (data?.topGainers ?? []).filter(
    (row) => vocation === "all" || vocationKey(row.vocation) === vocation,
  );
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3, visible);
  const remaining = Math.max(rows.length - visible, 0);
  const periodKey =
    PERIODS.find(([value]) => value === shownPeriod)?.[1] ?? "yesterday";

  useEffect(() => {
    if (!data?.world) return;
    // biome-ignore lint/suspicious/noDocumentCookie: a plain preference cookie read by the server page
    document.cookie = `${RANKING_WORLD_COOKIE}=${encodeURIComponent(data.world)}; path=/; max-age=31536000; samesite=lax`;
  }, [data?.world]);

  return (
    <div className="flex flex-col gap-4">
      <Filters
        world={world}
        period={period}
        vocation={vocation}
        onVocation={(value) => {
          setVocation(value);
          setVisible(FIRST_PAGE);
        }}
      />

      {isLoading ? (
        <RankingSkeleton label={t("loading")} />
      ) : (
        <Pending
          pending={isPlaceholderData}
          label={t("loading")}
          className="flex flex-col gap-4"
        >
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[32px] bg-paper-2 px-6 py-16 text-center shadow-[var(--shadow)]">
              <MagnifyingGlass
                size={36}
                aria-hidden="true"
                className="text-ink-3"
              />
              <p className="text-sm font-medium text-ink">
                {t("noResults.title")}
              </p>
              <p className="max-w-sm text-sm text-ink-2">
                {t("noResults.description")}
              </p>
            </div>
          ) : (
            <>
              <Podium rows={podium} locale={locale} />

              <section
                aria-labelledby="ranking-table"
                data-reveal=""
                className="rounded-[32px] bg-paper-2 px-4 pb-5 pt-4 shadow-[var(--shadow)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pb-2.5 pt-1.5">
                  <h2
                    id="ranking-table"
                    className="text-base font-semibold text-ink"
                  >
                    {t("tableTitle", {
                      world: shownWorld,
                      period: t(
                        `form.filter.options.${periodKey}`,
                      ).toLowerCase(),
                    })}
                  </h2>
                  <span className="text-[13px] text-ink-2">
                    {t("tableMeta", {
                      count: formatNumber(rows.length, locale),
                      ...(data?.updatedAt
                        ? {
                            date: formatDate(data.updatedAt, locale, {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                              hourCycle: "h23",
                              timeZone: "UTC",
                            }),
                          }
                        : { date: "—" }),
                    })}
                  </span>
                </div>

                {rest.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-separate border-spacing-y-1 text-sm tabular-nums">
                      <thead>
                        <tr className="text-left text-xs font-medium text-ink-2">
                          <th
                            scope="col"
                            className="w-12 px-3.5 py-1.5 font-medium"
                          >
                            #
                          </th>
                          <th scope="col" className="px-3.5 py-1.5 font-medium">
                            {t("table.headers.name")}
                          </th>
                          <th scope="col" className="px-3.5 py-1.5 font-medium">
                            {t("table.headers.vocation")}
                          </th>
                          <th
                            scope="col"
                            className="px-3.5 py-1.5 text-right font-medium"
                          >
                            {t("table.headers.level")}
                          </th>
                          <th
                            scope="col"
                            className="px-3.5 py-1.5 text-right font-medium"
                          >
                            {t("table.headers.xpGain")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {rest.map((row, i) => {
                          const key = vocationKey(row.vocation);
                          const tone = key
                            ? VOCATION_TONE[key]
                            : "bg-paper-3 text-ink";
                          const stripe = i % 2 === 0 ? "bg-paper-3" : "";
                          return (
                            <tr key={row.characterId}>
                              <td
                                className={cn(
                                  "rounded-l-[14px] px-3.5 py-2.5 text-ink-2",
                                  stripe,
                                )}
                              >
                                {i + 4}
                              </td>
                              <td className={cn("px-3.5 py-2.5", stripe)}>
                                <Link
                                  href={`/character/${encodeURIComponent(row.characterName)}`}
                                  className="relative inline-flex items-center gap-2.5 font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-[7px] after:content-[''] hover:underline"
                                >
                                  <VocationAvatar
                                    vocation={row.vocation}
                                    name={row.characterName}
                                    photoUrl={row.photoUrl}
                                    size={30}
                                  />
                                  {row.characterName}
                                </Link>
                              </td>
                              <td className={cn("px-3.5 py-2.5", stripe)}>
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-[3px] text-xs",
                                    tone,
                                  )}
                                >
                                  {key
                                    ? t(`vocationFilter.options.${key}`)
                                    : row.vocation}
                                </span>
                              </td>
                              <td
                                className={cn(
                                  "px-3.5 py-2.5 text-right",
                                  stripe,
                                )}
                              >
                                {formatNumber(row.level, locale)}
                              </td>
                              <td
                                className={cn(
                                  "rounded-r-[14px] px-3.5 py-2.5 text-right font-semibold text-brand-text",
                                  stripe,
                                )}
                              >
                                +{formatNumber(row.experienceGained, locale)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {remaining > 0 && (
                  <div className="mt-3 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisible((n) => n + PAGE_STEP)}
                      className="press h-11 rounded-full bg-paper-3 px-5 text-sm text-ink"
                    >
                      {t("showMore", {
                        n: formatNumber(Math.min(remaining, PAGE_STEP), locale),
                      })}
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </Pending>
      )}
    </div>
  );
};
