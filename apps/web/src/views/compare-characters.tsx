"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CrownIcon, Sword, TrendUp } from "@phosphor-icons/react";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { z } from "zod";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import type { CharacterData } from "@/models/character-data.model";
import { useCompareCharacters } from "@/queries/compare-characters.queries";
import { formatNumberToLocaleString } from "@/utils/format-number";

// ── Types ────────────────────────────────────────────────────────────────────

type CompareFormValues = {
  firstCharacter: string;
  secondCharacter: string;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function getMonthXP(c: CharacterData) {
  if (!c?.experienceTable) return 0;
  return c.experienceTable.reduce((acc, curr) => acc + curr.experience, 0);
}

function getMonthLevels(c: CharacterData) {
  if (!c?.experienceTable || c.experienceTable.length === 0) return 0;
  return (
    c.experienceTable[0].level -
    c.experienceTable[c.experienceTable.length - 1].level
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// ── CharHeader ───────────────────────────────────────────────────────────────

function CharHeader({
  char,
  side,
}: {
  char: CharacterData;
  side: "left" | "right";
}) {
  const info = char.character;
  const isLeft = side === "left";

  return (
    <div
      className={`flex flex-col items-center gap-3 py-6 px-4 ${isLeft ? "border-r border-border" : ""}`}
    >
      <div className="relative">
        <div
          className={`w-14 h-14 rounded-pill flex items-center justify-center font-sans text-lg font-medium border
          ${isLeft ? "bg-sage-light border-sage text-sage-dark" : "bg-paper-3 border-border text-ink-2"}`}
        >
          {initials(info.name)}
        </div>
      </div>
      <div className="text-center space-y-1">
        <div className="text-base font-medium text-ink">{info.name}</div>
        <div className="text-xs text-ink-3 font-mono">
          {info.vocation} · {info.world}
        </div>
        {info.guild?.name && (
          <div
            className={`text-[11px] font-medium ${isLeft ? "text-sage" : "text-ink-2"}`}
          >
            {info.guild.name}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <span className="font-mono text-[10px] bg-paper-3 border border-border rounded-pill px-3 py-1 text-ink-3">
          Lv {info.level}
        </span>
      </div>
    </div>
  );
}

// ── StatRow ──────────────────────────────────────────────────────────────────

function StatRow({
  label,
  a,
  b,
  fmtFn,
  higherWins = true,
}: {
  label: string;
  a: number;
  b: number;
  fmtFn?: (v: number) => string;
  higherWins?: boolean;
}) {
  const locale = useLocale();
  const fmt = fmtFn ?? ((v: number) => formatNumberToLocaleString(v, locale));
  const maxVal = Math.max(a, b) || 1;
  const aWins = higherWins ? a > b : a < b;
  const bWins = higherWins ? b > a : b < a;
  const tied = a === b;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_80px_minmax(0,1fr)] items-center border-b border-border px-3 py-3 last:border-0 sm:grid-cols-[1fr_100px_1fr] sm:px-4">
      {/* A side */}
      <div className="flex items-center gap-2 justify-end">
        <span
          className={`flex items-center font-mono text-sm transition-all ${aWins && !tied ? "font-medium text-sage" : "text-ink-3"}`}
        >
          {fmt(a)}
          {aWins && !tied && (
            <span className="ml-1">
              <CrownIcon />
            </span>
          )}
        </span>
        <div className="hidden h-1.5 w-16 overflow-hidden rounded-pill bg-paper-3 sm:block">
          <div
            className={`h-full rounded-pill transition-all duration-500 ${aWins && !tied ? "bg-sage" : "bg-ink-4"}`}
            style={{ width: `${(a / maxVal) * 100}%` }}
          />
        </div>
      </div>
      {/* Label */}
      <div className="font-mono text-[9px] text-ink-3/60 text-center uppercase tracking-widest px-1">
        {label}
      </div>
      {/* B side */}
      <div className="flex items-center gap-2">
        <div className="hidden h-1.5 w-16 overflow-hidden rounded-pill bg-paper-3 sm:block">
          <div
            className={`h-full rounded-pill transition-all duration-500 ${bWins && !tied ? "bg-sage" : "bg-ink-4"}`}
            style={{ width: `${(b / maxVal) * 100}%` }}
          />
        </div>
        <span
          className={`flex items-center font-mono text-sm transition-all ${bWins && !tied ? "font-medium text-sage" : "text-ink-3"}`}
        >
          {bWins && !tied && (
            <span className="mr-1 block">
              <CrownIcon />
            </span>
          )}
          {fmt(b)}
        </span>
      </div>
    </div>
  );
}

// ── Section label ─────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="py-2 px-4 bg-paper-3 border-y border-border font-mono text-[9px] text-ink-3 uppercase tracking-widest">
      {children}
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

function CompareSkeleton() {
  return (
    <div className="rounded-md border border-border bg-paper-2 overflow-hidden animate-pulse">
      <div className="grid grid-cols-[1fr_60px_1fr]">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col items-center gap-3 py-6 px-4">
            <div className="w-14 h-14 rounded-pill bg-paper-3" />
            <div className="space-y-2 text-center w-full">
              <div className="h-4 bg-paper-3 rounded-sm w-24 mx-auto" />
              <div className="h-3 bg-paper-4 rounded-sm w-32 mx-auto" />
            </div>
          </div>
        ))}
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="grid grid-cols-[1fr_100px_1fr] py-3 px-4 border-b border-border"
        >
          <div className="h-3 bg-paper-3 rounded-sm w-20 ml-auto" />
          <div className="h-3 bg-paper-4 rounded-sm w-16 mx-auto" />
          <div className="h-3 bg-paper-3 rounded-sm w-20" />
        </div>
      ))}
    </div>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────

export default function CompareCharactersView() {
  const [firstCharacter, setFirstCharacter] = useState("");
  const [secondCharacter, setSecondCharacter] = useState("");

  const {
    data: characters,
    isLoading,
    isError,
  } = useCompareCharacters({
    firstCharacter,
    secondCharacter,
  });

  const t = useTranslations("CompareCharactersPage");
  const locale = useLocale();
  const formSchema = useMemo(
    () =>
      z.object({
        firstCharacter: z.string().min(1, t("form.name.required")),
        secondCharacter: z.string().min(1, t("form.name.required")),
      }),
    [t],
  );

  const form = useForm<CompareFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { firstCharacter: "", secondCharacter: "" },
  });

  const onSubmit = (data: CompareFormValues) => {
    setFirstCharacter(data.firstCharacter);
    setSecondCharacter(data.secondCharacter);
  };

  const char1 = characters?.firstCharacter;
  const char2 = characters?.secondCharacter;

  // Build dual timeline chart data
  const chartData = (() => {
    if (!char1 || !char2) return [];
    const first = [...(char1.experienceTable || [])].reverse();
    const second = [...(char2.experienceTable || [])].reverse();
    const count = Math.min(30, Math.max(first.length, second.length));
    const name1 = char1.character.name;
    const name2 = char2.character.name;
    return Array.from({ length: count }, (_, i) => {
      const f = first[first.length - count + i];
      const s = second[second.length - count + i];
      const d = f?.date ?? s?.date;
      const label = d
        ? new Date(d).toLocaleDateString(locale, {
            month: "short",
            day: "numeric",
          })
        : t("comparison.chartDay", { day: i + 1 });
      return {
        name: label,
        [name1]: Math.max(0, f?.experience ?? 0),
        [name2]: Math.max(0, s?.experience ?? 0),
      };
    });
  })();

  return (
    <HydrationBoundaryCustom>
      <div className="mx-auto flex min-h-[85vh] w-full flex-col gap-10 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
        <SharedBreadcrumb className="mb-3" items={[{ label: t("badge") }]} />

        {/* Header */}
        <div className="pb-6 mb-6 border-b border-border">
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
            {t("title")}
          </h1>
          <p className="font-mono text-[12px] text-ink-3">{t("description")}</p>
        </div>

        {/* Search form */}
        <div className="w-full max-w-3xl mx-auto p-6 md:p-8 rounded-md border border-border bg-paper-2">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
                <FormField
                  control={form.control}
                  name="firstCharacter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium uppercase tracking-wider text-ink-3">
                        {t("form.firstCharacter.label")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-paper border-border rounded-md py-6 px-4"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-terra text-xs" />
                    </FormItem>
                  )}
                />
                <div className="flex justify-center">
                  <div className="h-10 w-10 rounded-pill border border-border bg-paper-3 flex items-center justify-center text-ink-3">
                    <Sword className="h-5 w-5 text-ink-3" />
                  </div>
                </div>
                <FormField
                  control={form.control}
                  name="secondCharacter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-medium uppercase tracking-wider text-ink-3">
                        {t("form.secondCharacter.label")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-paper border-border rounded-md py-6 px-4"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-terra text-xs" />
                    </FormItem>
                  )}
                />
              </div>
              <Button
                type="submit"
                className="w-full rounded-md py-6 font-medium bg-sage hover:bg-sage-dark text-paper"
              >
                {t("form.submit.label")}
              </Button>
            </form>
          </Form>
        </div>

        {/* Results */}
        {isLoading ? (
          <CompareSkeleton />
        ) : isError ? (
          <div className="w-full max-w-2xl mx-auto p-6 rounded-md border border-terra/20 bg-terra-light/10 text-terra text-center text-sm">
            {t("error")}
          </div>
        ) : char1 && char2 ? (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* ── Comparison card ── */}
            <div className="rounded-md border border-border bg-paper-2 overflow-hidden">
              {/* Character headers */}
              <div className="grid grid-cols-[1fr_60px_1fr]">
                <CharHeader char={char1} side="left" />
                <div className="flex items-center justify-center border-x border-border">
                  <div className="w-8 h-8 rounded-pill border border-border bg-paper-3 flex items-center justify-center">
                    <Sword className="w-4 h-4 text-ink-3" />
                  </div>
                </div>
                <CharHeader char={char2} side="right" />
              </div>

              {/* Level & Progress */}
              <SectionLabel>{t("comparison.levelProgress")}</SectionLabel>
              <StatRow
                label={t("card.level")}
                a={Number(char1.character.level)}
                b={Number(char2.character.level)}
                fmtFn={(v) => String(v)}
              />
              <StatRow
                label={t("card.experience")}
                a={char1.experienceTable[0]?.totalExperience ?? 0}
                b={char2.experienceTable[0]?.totalExperience ?? 0}
              />
              <StatRow
                label={t("comparison.xp30Days")}
                a={getMonthXP(char1)}
                b={getMonthXP(char2)}
              />
              <StatRow
                label={t("comparison.levels30Days")}
                a={getMonthLevels(char1)}
                b={getMonthLevels(char2)}
                fmtFn={(v) => String(v)}
              />
              <StatRow
                label={t("card.medianXPByDay")}
                a={Math.round(getMonthXP(char1) / 30)}
                b={Math.round(getMonthXP(char2) / 30)}
              />
              <StatRow
                label={t("card.medianXPByWeek")}
                a={Math.round(getMonthXP(char1) / 4.3)}
                b={Math.round(getMonthXP(char2) / 4.3)}
              />

              {/* Account */}
              <SectionLabel>{t("comparison.account")}</SectionLabel>
              <StatRow
                label={t("comparison.streak")}
                a={char1.character.streak ?? 0}
                b={char2.character.streak ?? 0}
                fmtFn={(v) => t("comparison.dayAbbreviation", { days: v })}
              />
            </div>

            {/* ── XP Timeline chart ── */}
            {chartData.length > 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <TrendUp className="h-5 w-5 text-sage" />
                  <h3 className="text-xl font-medium tracking-tight text-ink">
                    {t("xpHistoryTitle")}
                  </h3>
                </div>
                <div className="p-6 rounded-md border border-border bg-paper-2 h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        stroke="var(--color-ink-3)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="var(--color-ink-3)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        tickFormatter={(v) =>
                          v >= 1e6
                            ? `${(v / 1e6).toFixed(1)}M`
                            : v >= 1e3
                              ? `${(v / 1e3).toFixed(0)}k`
                              : v
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--color-paper-2)",
                          borderColor: "var(--border)",
                          borderRadius: "var(--radius-md)",
                          fontSize: "12px",
                        }}
                        labelStyle={{
                          fontWeight: "bold",
                          color: "var(--color-ink)",
                          marginBottom: "4px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey={char1.character.name}
                        stroke="var(--sage)"
                        strokeWidth={2}
                        fill="transparent"
                      />
                      <Area
                        type="monotone"
                        dataKey={char2.character.name}
                        stroke="var(--color-ink-3)"
                        strokeWidth={2}
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        ) : null}
        <PartnershipCard
          placement="compare-characters-results"
          className="mt-6"
        />
      </div>
    </HydrationBoundaryCustom>
  );
}
