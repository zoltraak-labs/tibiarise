"use client";
import {
  AchievementBadge,
  type AchievementTier,
  type FrameTier,
  ProfileFrame,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  VocationAvatar,
} from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { track, trackToolUsedOnce } from "@/lib/analytics";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import type { CharacterData } from "@/models/character-data.model";
import { useCompareCharacters } from "@/queries/compare-characters.queries";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import {
  type BadgeId,
  type BadgeTier,
  calculateBadges,
  frameTierOf,
} from "@/utils/calculate-badges";

// ── Types ────────────────────────────────────────────────────────────────────

interface FormValues {
  firstCharacter: string;
  secondCharacter: string;
}

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

// ── Helpers ──────────────────────────────────────────────────────────────────

/** The same four numbers the character page shows, from the same table. */
function getStats(c: CharacterData) {
  const table = c.experienceTable ?? [];
  const last30 = table.slice(0, 30);
  const total = last30.reduce((sum, day) => sum + day.experience, 0);
  return {
    level: Number(c.character.level),
    totalXp: table[0]?.totalExperience ?? 0,
    xp30: total,
    avgDay: Math.round(total / (last30.length || 1)),
    bestDay: last30.length ? Math.max(...last30.map((d) => d.experience)) : 0,
    activeDays: last30.filter((d) => d.experience > 0).length,
    observedDays: last30.length,
  };
}

function topTier(c: CharacterData): FrameTier {
  return frameTierOf(calculateBadges(c));
}

// ── Header column ────────────────────────────────────────────────────────────

function CharColumn({
  char,
  inputLabel,
  placeholder,
  inputProps,
  invalid,
}: {
  char?: CharacterData;
  inputLabel: string;
  placeholder: string;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
  invalid: boolean;
}) {
  const t = useTranslations("CompareCharactersPage");
  const info = char?.character;

  return (
    <div className="flex flex-col items-center gap-2.5 text-center">
      <ProfileFrame tier={char ? topTier(char) : "none"} size={112}>
        <VocationAvatar
          vocation={info?.vocation}
          name={info?.name}
          photoUrl={info?.images?.avatarUrl}
          size="fill"
        />
      </ProfileFrame>
      <div
        className="min-h-[38px] font-display text-[30px] font-semibold leading-[1.2] tracking-[-0.015em] text-ink"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {info?.name}
      </div>
      <div className="min-h-5 text-[13px] text-ink-3">
        {info &&
          [
            info.vocation,
            info.world,
            t("stats.levelChip", { level: info.level }),
          ]
            .filter(Boolean)
            .join(" · ")}
      </div>
      <label className="flex h-11 w-full max-w-[220px] items-center rounded-full bg-paper-3 px-3.5">
        <span className="sr-only">{inputLabel}</span>
        <input
          {...inputProps}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
        />
      </label>
    </div>
  );
}

// ── Metric row ───────────────────────────────────────────────────────────────

/** Three columns from 640px up; on phones the label sits on top of the pair. */
const ROW_GRID =
  "grid grid-cols-2 items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)] sm:gap-4";
const ROW_LABEL =
  "order-first col-span-2 text-center sm:order-none sm:col-span-1";

function MetricRow({
  label,
  a,
  b,
  display = [String(a), String(b)],
}: {
  label: string;
  a: number;
  b: number;
  display?: [string, string];
}) {
  const max = Math.max(a, b) || 1;
  // Bars start empty and fill to their share once the row has painted.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setFilled(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
  const share = (n: number) => (filled ? `${(n / max) * 100}%` : "0%");
  const aWins = a >= b;
  const bWins = b >= a;
  const value = (wins: boolean) =>
    `text-[15px] tabular-nums sm:text-[16px] ${wins ? "font-semibold text-ink" : "text-ink-3"}`;
  const bar = (wins: boolean) =>
    `h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${wins ? "bg-brand" : "bg-ink-4"}`;

  return (
    <div className={`${ROW_GRID} border-t border-border py-3`}>
      <div className="flex min-w-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <span className={value(aWins)}>{display[0]}</span>
        <div
          aria-hidden="true"
          className="flex h-2.5 w-full shrink-0 justify-end rounded-full bg-paper-3 sm:w-[45%]"
        >
          <div className={bar(aWins)} style={{ width: share(a) }} />
        </div>
      </div>
      <div className={`${ROW_LABEL} text-[13px] text-ink-3`}>{label}</div>
      <div className="flex min-w-0 flex-col-reverse items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <div
          aria-hidden="true"
          className="h-2.5 w-full shrink-0 rounded-full bg-paper-3 sm:w-[45%]"
        >
          <div className={bar(bWins)} style={{ width: share(b) }} />
        </div>
        <span className={value(bWins)}>{display[1]}</span>
      </div>
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

function CompareSkeleton() {
  const t = useTranslations("CompareCharactersPage");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="animate-pulse rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] motion-reduce:animate-none"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className={`${ROW_GRID} border-t border-border py-4`}>
          <div className="ml-auto h-3 w-24 rounded-full bg-paper-3" />
          <div
            className={`${ROW_LABEL} mx-auto h-3 w-16 rounded-full bg-paper-3`}
          />
          <div className="h-3 w-24 rounded-full bg-paper-3" />
        </div>
      ))}
    </div>
  );
}

// ── Achievements ─────────────────────────────────────────────────────────────

const DUEL_ORDER: BadgeId[] = [
  "ascensao",
  "a_grande_conta",
  "presenca",
  "predador",
  "sem_intervalo",
  "forca_do_grupo",
  "cacador_de_ouro",
];

const TIER_RANK: Record<BadgeTier, number> = {
  none: 0,
  novato: 1,
  cacador: 2,
  veterano: 3,
  mestre: 4,
  lendario: 5,
};

/** Achievements side by side, with a score of how many each character wins. */
function AchievementDuel({ a, b }: { a: CharacterData; b: CharacterData }) {
  const t = useTranslations("CompareCharactersPage");
  const tHeader = useTranslations("CharacterPage.header");
  const badgesA = calculateBadges(a);
  const badgesB = calculateBadges(b);

  // Only achievements both sides can show (Caçador de Ouro needs shared profit).
  const rows = DUEL_ORDER.flatMap((id) => {
    const left = badgesA.find((badge) => badge.id === id);
    const right = badgesB.find((badge) => badge.id === id);
    return left && right ? [{ id, left: left.tier, right: right.tier }] : [];
  });
  const winsLeft = rows.filter(
    (r) => TIER_RANK[r.left] > TIER_RANK[r.right],
  ).length;
  const winsRight = rows.filter(
    (r) => TIER_RANK[r.right] > TIER_RANK[r.left],
  ).length;
  const ties = rows.length - winsLeft - winsRight;
  const tierLabel = (tier: BadgeTier) =>
    tier === "none" ? t("duel.none") : tHeader(`tiers.${tier}`);

  return (
    <section
      aria-labelledby="duel-title"
      data-reveal=""
      className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="duel-title" className="text-[16px] font-semibold text-ink">
          {t("duel.title")}
        </h2>
        <span className="text-[13px] text-ink-3">
          {t("duel.summary", {
            left: a.character.name,
            right: b.character.name,
            wl: winsLeft,
            wr: winsRight,
            ties,
          })}
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {rows.map((row) => {
          const name = tHeader(`badges.${row.id}`);
          const badge = (tier: BadgeTier) => (
            <AchievementBadge
              glyph={BADGE_GLYPHS[row.id]}
              tier={tier as AchievementTier}
              locked={tier === "none"}
              size={52}
              label={`${name} · ${tierLabel(tier)}`}
            />
          );
          return (
            <li key={row.id} className={`${ROW_GRID} py-2`}>
              <div className="flex flex-col-reverse items-center gap-1 sm:flex-row sm:justify-end sm:gap-3">
                <span className="text-[13px] text-ink-3">
                  {tierLabel(row.left)}
                </span>
                {badge(row.left)}
              </div>
              <div className={`${ROW_LABEL} text-[14px] font-medium text-ink`}>
                {name}
              </div>
              <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3">
                {badge(row.right)}
                <span className="text-[13px] text-ink-3">
                  {tierLabel(row.right)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Next syncs useSearchParams with the native history API. */
function writeNames(first: string, second: string) {
  const query = new URLSearchParams({ a: first, b: second });
  window.history.pushState(null, "", `${window.location.pathname}?${query}`);
}

// ── Main view ─────────────────────────────────────────────────────────────────

export default function CompareCharactersView() {
  // Links can prefill the names: the profile's "Comparar" button sends
  // ?first=Name; ?second=Name and the short ?a=&b= forms also work.
  const searchParams = useSearchParams();
  const param = (...keys: string[]) =>
    keys.map((key) => searchParams.get(key)?.trim()).find(Boolean) ?? "";
  // The URL holds the pair on screen, so the address bar is the link to share.
  const firstCharacter = param("first", "a");
  const secondCharacter = param("second", "b");

  const {
    data: characters,
    isLoading,
    isError,
  } = useCompareCharacters({ firstCharacter, secondCharacter });

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { firstCharacter, secondCharacter },
  });

  const t = useTranslations("CompareCharactersPage");
  const general = useTranslations("ToolsPage");
  const locale = useLocale() as AppLocale;

  const onSubmit = (data: FormValues) => {
    trackToolUsedOnce("compare_characters");
    writeNames(data.firstCharacter.trim(), data.secondCharacter.trim());
  };

  // Back and forward change the pair without going through the form.
  useEffect(() => {
    if (firstCharacter) setValue("firstCharacter", firstCharacter);
    if (secondCharacter) setValue("secondCharacter", secondCharacter);
  }, [firstCharacter, secondCharacter, setValue]);

  const copyLink = async () => {
    track("share_action", { surface: "compare", action: "copy_link" });
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  const swap = () => {
    const { firstCharacter: one, secondCharacter: two } = getValues();
    setValue("firstCharacter", two);
    setValue("secondCharacter", one);
    if (characters) writeNames(secondCharacter, firstCharacter);
  };

  const char1 = characters?.firstCharacter;
  const char2 = characters?.secondCharacter;

  // Dual timeline chart data, aligned by calendar day (not array position).
  const chartData = (() => {
    if (!char1 || !char2) return [];
    const table1 = char1.experienceTable || [];
    const table2 = char2.experienceTable || [];

    // Snapshots are captured at each character's own time, so align them by
    // the hunted day of their server-save cycle, which both tables share.
    const map1 = new Map(table1.map((e) => [e.day, e.experience]));
    const map2 = new Map(table2.map((e) => [e.day, e.experience]));

    const allDates = [...new Set([...map1.keys(), ...map2.keys()])]
      .sort()
      .slice(-30);

    return allDates.map((date) => ({
      date,
      name: formatDate(date, locale, {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      [char1.character.name]: map1.get(date) ?? null,
      [char2.character.name]: map2.get(date) ?? null,
      _overlap: map1.has(date) && map2.has(date),
    }));
  })();

  const overlapDays = chartData.filter((d) => d._overlap);
  const stats1 = char1 ? getStats(char1) : null;
  const stats2 = char2 ? getStats(char2) : null;
  const fmt = (v: number) => formatNumber(v, locale);
  const periodFrom = overlapDays[0]?.date;
  const periodTo = overlapDays[overlapDays.length - 1]?.date;
  const shortDate = (date: string) =>
    formatDate(date, locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  return (
    <HydrationBoundaryCustom>
      <div className={TOOL_PAGE_CLASS}>
        <ToolHeader backLabel={general("heading")} title={t("title")} />

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="rounded-[36px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-7"
        >
          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <CharColumn
              char={char1}
              inputLabel={t("form.firstCharacter.label")}
              placeholder={t("form.name.placeholder")}
              inputProps={register("firstCharacter", { required: true })}
              invalid={!!errors.firstCharacter}
            />
            <button
              type="button"
              onClick={swap}
              aria-label={t("stats.swap")}
              title={t("stats.swap")}
              className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-full bg-ink text-paper"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 7h12l-3-3 M16 13H4l3 3" />
              </svg>
            </button>
            <CharColumn
              char={char2}
              inputLabel={t("form.secondCharacter.label")}
              placeholder={t("form.name.placeholder")}
              inputProps={register("secondCharacter", { required: true })}
              invalid={!!errors.secondCharacter}
            />
          </div>
          {(errors.firstCharacter || errors.secondCharacter) && (
            <p
              role="alert"
              className="mt-3 text-center text-[13px] text-danger"
            >
              {t("formRequired")}
            </p>
          )}
          <button
            type="submit"
            className="press mx-auto mt-5 flex h-11 w-full max-w-[320px] items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-[#0d0e10]"
          >
            {t("form.submit.label")}
          </button>
        </form>

        {isLoading ? (
          <CompareSkeleton />
        ) : isError ? (
          <div
            role="alert"
            className="rounded-[24px] bg-paper-2 p-6 text-center text-[14px] text-danger shadow-[var(--shadow)]"
          >
            {t("error")}
          </div>
        ) : char1 && char2 && stats1 && stats2 ? (
          <div className="flex flex-col gap-4 animate-in fade-in duration-500 motion-reduce:animate-none">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="press inline-flex h-11 items-center self-center rounded-full bg-paper-2 px-5 text-[14px] text-ink shadow-[var(--shadow)]"
            >
              {t("copyLink")}
            </button>
            <section
              aria-labelledby="numbers-title"
              data-reveal=""
              className="rounded-[32px] bg-paper-2 px-6 pb-4 pt-3 shadow-[var(--shadow)]"
            >
              <h2
                id="numbers-title"
                className="py-3 text-[16px] font-semibold text-ink"
              >
                {t("metricsTitle")}
              </h2>
              <MetricRow
                label={t("stats.level")}
                a={stats1.level}
                b={stats2.level}
              />
              <MetricRow
                label={t("stats.totalXp")}
                a={stats1.totalXp}
                b={stats2.totalXp}
                display={[fmt(stats1.totalXp), fmt(stats2.totalXp)]}
              />
              <MetricRow
                label={t("stats.xp30")}
                a={stats1.xp30}
                b={stats2.xp30}
                display={[fmt(stats1.xp30), fmt(stats2.xp30)]}
              />
              <MetricRow
                label={t("stats.avgDay")}
                a={stats1.avgDay}
                b={stats2.avgDay}
                display={[fmt(stats1.avgDay), fmt(stats2.avgDay)]}
              />
              <MetricRow
                label={t("stats.bestDay")}
                a={stats1.bestDay}
                b={stats2.bestDay}
                display={[fmt(stats1.bestDay), fmt(stats2.bestDay)]}
              />
              <MetricRow
                label={t("stats.activeDays")}
                a={stats1.activeDays}
                b={stats2.activeDays}
                display={[
                  `${stats1.activeDays} / ${stats1.observedDays}`,
                  `${stats2.activeDays} / ${stats2.observedDays}`,
                ]}
              />
            </section>

            <AchievementDuel a={char1} b={char2} />

            {chartData.length > 1 && (
              <section
                aria-labelledby="xp-history-title"
                data-reveal=""
                className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
              >
                <h2
                  id="xp-history-title"
                  className="text-[16px] font-semibold text-ink"
                >
                  {t("xpHistoryTitle")}
                </h2>
                <p className="mt-1 text-[13px] text-ink-3">
                  {t("overlap", {
                    matched: overlapDays.length,
                    total: chartData.length,
                  })}
                </p>
                {overlapDays.length < 5 && (
                  <p
                    role="note"
                    className="mt-2 rounded-[14px] bg-paper-3 px-3 py-2 text-[12px] text-ink-2"
                  >
                    {t("limitedOverlap")}
                  </p>
                )}
                <div className="mt-4 h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        stroke="var(--color-ink-3)"
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                      />
                      <YAxis
                        width={64}
                        stroke="var(--color-ink-3)"
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        tickFormatter={(v) => formatCompact(Number(v), locale)}
                      />
                      <Tooltip
                        formatter={(v) => fmt(Number(v))}
                        contentStyle={{
                          backgroundColor: "var(--color-paper-2)",
                          border: "none",
                          boxShadow: "var(--shadow)",
                          borderRadius: "14px",
                          fontSize: "12px",
                        }}
                        labelStyle={{
                          fontWeight: "bold",
                          color: "var(--color-ink)",
                          marginBottom: "4px",
                        }}
                      />
                      <Legend
                        iconType="plainline"
                        wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                      />
                      <Area
                        type="monotone"
                        dataKey={char1.character.name}
                        stroke="var(--brand)"
                        strokeWidth={2}
                        fill="transparent"
                        connectNulls
                      />
                      <Area
                        type="monotone"
                        dataKey={char2.character.name}
                        stroke="var(--color-ink-3)"
                        strokeWidth={2}
                        fill="transparent"
                        connectNulls
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                {/* Accessible table alternative to the chart (mobile) */}
                <div className="mt-4 overflow-x-auto sm:hidden">
                  <Table aria-label={t("xpTable.label")}>
                    <TableHeader>
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead>{t("xpTable.date")}</TableHead>
                        <TableHead className="text-right">
                          {char1.character.name}
                        </TableHead>
                        <TableHead className="text-right">
                          {char2.character.name}
                        </TableHead>
                        <TableHead className="text-right">
                          {t("xpTable.overlapCol")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...chartData].reverse().map((d) => (
                        <TableRow key={d.date}>
                          <TableCell className="text-[12px] text-ink-3">
                            {d.name}
                          </TableCell>
                          <TableCell className="text-right text-[12px]">
                            {d[char1.character.name] != null
                              ? fmt(d[char1.character.name] as number)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right text-[12px]">
                            {d[char2.character.name] != null
                              ? fmt(d[char2.character.name] as number)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right text-[12px] text-ink-3">
                            {d._overlap ? t("xpTable.yes") : t("xpTable.no")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
            )}

            {periodFrom && periodTo && (
              <p className="text-center text-[13px] text-ink-3">
                {t("periodNote", {
                  from: shortDate(periodFrom),
                  to: shortDate(periodTo),
                })}
              </p>
            )}
          </div>
        ) : null}
        <PartnershipCard
          placement="compare-characters-results"
          className="mt-2"
        />
      </div>
    </HydrationBoundaryCustom>
  );
}
