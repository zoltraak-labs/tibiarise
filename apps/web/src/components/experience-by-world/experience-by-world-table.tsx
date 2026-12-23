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
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ALL_WORLDS,
  ByWorldFilter,
  type PlayerExperienceByWorld,
  RANKING_WORLD_COOKIE,
} from "@/models/experience-by-world.model";
import {
  setRankingParams,
  useGetExperienceByWorld,
  useRankingParams,
} from "@/queries/experience-by-world.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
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

  const label = (value: string) =>
    value === ALL_WORLDS ? t("allWorlds") : value;
  const worlds = [ALL_WORLDS, ...(data?.worlds ?? [])].filter((name) =>
    label(name).toLowerCase().includes(query.trim().toLowerCase()),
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
          <span className="font-semibold">{label(world)}</span>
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
                {label(name)}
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

/** Marks the signed-in user's own character. */
function MineBadge() {
  const t = useTranslations("ExperienceByWorldPage.mine");
  return (
    <span className="shrink-0 rounded-full bg-brand px-2 py-px text-[11px] font-semibold text-[#0d0e10]">
      {t("badge")}
    </span>
  );
}

function Podium({
  rows,
  locale,
  mine,
  showWorld,
}: {
  rows: PlayerExperienceByWorld[];
  locale: AppLocale;
  mine: ReadonlySet<string>;
  showWorld: boolean;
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
            {mine.has(player.characterId) && <MineBadge />}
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
              {showWorld && ` · ${player.world}`}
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
  const { data: session } = useSession();
  const { data: characters } = useGetUserCharacters(session?.user?.email ?? "");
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
  const mine = new Set(
    (Array.isArray(characters) ? characters : []).map(({ id }) => id),
  );
  const myRows = rows.flatMap((row, index) =>
    mine.has(row.characterId) ? [{ row, rank: index + 1 }] : [],
  );
  const showWorld = shownWorld === ALL_WORLDS;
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
              {myRows.length > 0 && (
                <ul
                  aria-label={t("mine.label")}
                  className="max-sm:mb-3 flex flex-wrap gap-2"
                >
                  {myRows.map(({ row, rank }) => (
                    <li key={row.characterId}>
                      <Link
                        href={`/character/${encodeURIComponent(row.characterName)}`}
                        className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-tint px-4 text-sm font-medium text-brand-text"
                      >
                        {t("mine.item", { name: row.characterName, rank })}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <Podium
                rows={podium}
                locale={locale}
                mine={mine}
                showWorld={showWorld}
              />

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
                      world: showWorld ? t("allWorlds") : shownWorld,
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
                    <table className="w-full border-separate border-spacing-y-1 text-sm tabular-nums">
                      <thead>
                        <tr className="text-left text-xs font-medium text-ink-2">
                          <th
                            scope="col"
                            className="w-8 py-1.5 pl-2.5 pr-1 font-medium md:w-12 md:px-3.5"
                          >
                            #
                          </th>
                          <th
                            scope="col"
                            className="px-2 py-1.5 font-medium md:px-3.5"
                          >
                            {t("table.headers.name")}
                          </th>
                          <th
                            scope="col"
                            className="hidden px-3.5 py-1.5 font-medium md:table-cell"
                          >
                            {t("table.headers.vocation")}
                          </th>
                          <th
                            scope="col"
                            className="hidden px-3.5 py-1.5 text-right font-medium md:table-cell"
                          >
                            {t("table.headers.level")}
                          </th>
                          <th
                            scope="col"
                            className="px-2.5 py-1.5 text-right font-medium md:px-3.5"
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
                          const isMine = mine.has(row.characterId);
                          const stripe = isMine
                            ? "bg-brand-tint"
                            : i % 2 === 0
                              ? "bg-paper-3"
                              : "";
                          const vocationName = key
                            ? t(`vocationFilter.options.${key}`)
                            : row.vocation;
                          return (
                            <tr key={row.characterId}>
                              <td
                                className={cn(
                                  "rounded-l-[14px] py-2.5 pl-2.5 pr-1 text-ink-2 md:px-3.5",
                                  stripe,
                                )}
                              >
                                {i + 4}
                              </td>
                              {/* max-w-0 lets a long name truncate instead of widening the table. */}
                              <td
                                className={cn(
                                  "w-full max-w-0 px-2 py-2.5 md:w-auto md:max-w-none md:px-3.5",
                                  stripe,
                                )}
                              >
                                <Link
                                  href={`/character/${encodeURIComponent(row.characterName)}`}
                                  className="relative inline-flex max-w-full items-center gap-2.5 font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-[7px] after:content-[''] hover:underline"
                                >
                                  <VocationAvatar
                                    vocation={row.vocation}
                                    name={row.characterName}
                                    photoUrl={row.photoUrl}
                                    size={30}
                                  />
                                  <span className="min-w-0">
                                    <span className="flex items-center gap-1.5">
                                      <span className="truncate">
                                        {row.characterName}
                                      </span>
                                      {isMine && <MineBadge />}
                                    </span>
                                    <span
                                      className={cn(
                                        "block truncate text-xs font-normal text-ink-2",
                                        !showWorld && "md:hidden",
                                      )}
                                    >
                                      <span className="md:hidden">
                                        {vocationName} ·{" "}
                                        {t("table.lvPrefix", { n: row.level })}
                                        {showWorld && " · "}
                                      </span>
                                      {showWorld && row.world}
                                    </span>
                                  </span>
                                </Link>
                              </td>
                              <td
                                className={cn(
                                  "hidden px-3.5 py-2.5 md:table-cell",
                                  stripe,
                                )}
                              >
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-[3px] text-xs",
                                    tone,
                                  )}
                                >
                                  {vocationName}
                                </span>
                              </td>
                              <td
                                className={cn(
                                  "hidden px-3.5 py-2.5 text-right md:table-cell",
                                  stripe,
                                )}
                              >
                                {formatNumber(row.level, locale)}
                              </td>
                              <td
                                className={cn(
                                  "whitespace-nowrap rounded-r-[14px] px-2.5 py-2.5 text-right font-semibold text-brand-text md:px-3.5",
                                  stripe,
                                )}
                              >
                                <span className="md:hidden">
                                  +{formatCompact(row.experienceGained, locale)}
                                </span>
                                <span className="hidden md:inline">
                                  +{formatNumber(row.experienceGained, locale)}
                                </span>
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
