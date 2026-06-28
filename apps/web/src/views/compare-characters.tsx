"use client";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { Skeleton } from "@tibiarise/ui";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@tibiarise/ui";
import { Input } from "@tibiarise/ui";
import { Button } from "@tibiarise/ui";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { useCompareCharacters } from "@/queries/compare-characters.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sword, TrendUp } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { CharacterData } from "@/models/character-data.model";

// ── Types ────────────────────────────────────────────────────────────────────

const formSchema = z.object({
  firstCharacter: z.string().min(1, "Name is required"),
  secondCharacter: z.string().min(1, "Name is required"),
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function getMonthXP(c: CharacterData) {
  if (!c?.experienceTable) return 0;
  return c.experienceTable.reduce((acc, curr) => acc + curr.experience, 0);
}

function getMonthLevels(c: CharacterData) {
  if (!c?.experienceTable || c.experienceTable.length === 0) return 0;
  return c.experienceTable[0].level - c.experienceTable[c.experienceTable.length - 1].level;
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

function CharHeader({ char, side }: { char: CharacterData; side: "left" | "right" }) {
  const info = char.character;
  const isLeft = side === "left";

  return (
    <div className={`flex flex-col items-center gap-3 py-6 px-4 ${isLeft ? "border-r border-border/30" : ""}`}>
      <div className="relative">
        <div className={`w-14 h-14 rounded-full flex items-center justify-center font-mono text-lg font-bold
          ${isLeft ? "bg-primary/15 border-2 border-primary/30 text-primary" : "bg-secondary/15 border-2 border-secondary/30 text-secondary"}`}>
          {initials(info.name)}
        </div>
      </div>
      <div className="text-center space-y-1">
        <div className="text-base font-bold text-foreground">{info.name}</div>
        <div className="text-xs text-muted-foreground font-mono">{info.vocation} · {info.world}</div>
        {info.guild?.name && (
          <div className={`text-[11px] font-semibold ${isLeft ? "text-primary" : "text-secondary"}`}>
            {info.guild.name}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <span className="font-mono text-[10px] bg-white/5 border border-white/10 rounded-full px-3 py-1 text-muted-foreground">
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
  const fmt = fmtFn ?? ((v: number) => formatNumberToLocale(v));
  const maxVal = Math.max(a, b) || 1;
  const aWins = higherWins ? a > b : a < b;
  const bWins = higherWins ? b > a : b < a;
  const tied = a === b;

  return (
    <div className="grid grid-cols-[1fr_100px_1fr] items-center py-3 px-4 border-b border-border/20 last:border-0">
      {/* A side */}
      <div className="flex items-center gap-2 justify-end">
        <span className={`font-mono text-sm transition-all ${aWins && !tied ? "font-bold text-primary" : "text-muted-foreground"}`}>
          {fmt(a)}
          {aWins && !tied && <span className="ml-1">👑</span>}
        </span>
        <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${aWins && !tied ? "bg-primary" : "bg-white/20"}`}
            style={{ width: `${(a / maxVal) * 100}%` }}
          />
        </div>
      </div>
      {/* Label */}
      <div className="font-mono text-[9px] text-muted-foreground/60 text-center uppercase tracking-widest px-1">
        {label}
      </div>
      {/* B side */}
      <div className="flex items-center gap-2">
        <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${bWins && !tied ? "bg-secondary" : "bg-white/20"}`}
            style={{ width: `${(b / maxVal) * 100}%` }}
          />
        </div>
        <span className={`font-mono text-sm transition-all ${bWins && !tied ? "font-bold text-secondary" : "text-muted-foreground"}`}>
          {bWins && !tied && <span className="mr-1">👑</span>}
          {fmt(b)}
        </span>
      </div>
    </div>
  );
}

// ── Section label ─────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="py-2 px-4 bg-white/[0.03] border-y border-border/20 font-mono text-[9px] text-muted-foreground/50 uppercase tracking-widest">
      {children}
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

function CompareSkeleton() {
  return (
    <div className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-md overflow-hidden animate-pulse">
      <div className="grid grid-cols-[1fr_60px_1fr]">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col items-center gap-3 py-6 px-4">
            <div className="w-14 h-14 rounded-full bg-white/10" />
            <div className="space-y-2 text-center w-full">
              <div className="h-4 bg-white/10 rounded w-24 mx-auto" />
              <div className="h-3 bg-white/5 rounded w-32 mx-auto" />
            </div>
          </div>
        ))}
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="grid grid-cols-[1fr_100px_1fr] py-3 px-4 border-b border-border/20">
          <div className="h-3 bg-white/10 rounded w-20 ml-auto" />
          <div className="h-3 bg-white/5 rounded w-16 mx-auto" />
          <div className="h-3 bg-white/10 rounded w-20" />
        </div>
      ))}
    </div>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────

export default function CompareCharactersView() {
  const [firstCharacter, setFirstCharacter] = useState("");
  const [secondCharacter, setSecondCharacter] = useState("");

  const { data: characters, isLoading, isError } = useCompareCharacters({
    firstCharacter,
    secondCharacter,
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { firstCharacter: "", secondCharacter: "" },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    setFirstCharacter(data.firstCharacter);
    setSecondCharacter(data.secondCharacter);
  };

  const t = useTranslations("CompareCharactersPage");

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
        ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
        : `Day ${i + 1}`;
      return {
        name: label,
        [name1]: Math.max(0, f?.experience ?? 0),
        [name2]: Math.max(0, s?.experience ?? 0),
      };
    });
  })();

  return (
    <HydrationBoundaryCustom>
      <div className="mx-auto w-full min-h-[85vh] flex flex-col gap-10 container py-6 max-w-5xl">
        <SharedBreadcrumb
          items={[{ label: "Tools", href: "/tools" }, { label: t("title") }]}
          className="mb-1"
        />

        {/* Hero */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium tracking-wide text-primary uppercase">
            <Sword className="h-3 w-3" /> {t("badge")}
          </div>
          <h2 className="text-3xl md:text-5xl font-black tracking-tight text-foreground">
            {t("title")}
          </h2>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            {t("description")}
          </p>
        </div>

        {/* Search form */}
        <div className="w-full max-w-3xl mx-auto glass-premium p-6 md:p-8 rounded-xl border border-white/10 bg-white/[0.02]">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
                <FormField
                  control={form.control}
                  name="firstCharacter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("form.firstCharacter.label")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-black/30 border-white/10 rounded-xl py-6 px-4"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-rose-400 text-xs" />
                    </FormItem>
                  )}
                />
                <div className="flex justify-center">
                  <div className="h-10 w-10 rounded-full border border-white/10 bg-white/5 flex items-center justify-center text-muted-foreground">
                    <Sword className="h-5 w-5 text-white/60" />
                  </div>
                </div>
                <FormField
                  control={form.control}
                  name="secondCharacter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("form.secondCharacter.label")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-black/30 border-white/10 rounded-xl py-6 px-4"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-rose-400 text-xs" />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" className="w-full rounded-xl py-6 font-extrabold">
                {t("form.submit.label")}
              </Button>
            </form>
          </Form>
        </div>

        {/* Results */}
        {isLoading ? (
          <CompareSkeleton />
        ) : isError ? (
          <div className="w-full max-w-2xl mx-auto p-6 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-200 text-center text-sm">
            {t("error")}
          </div>
        ) : char1 && char2 ? (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* ── Comparison card ── */}
            <div className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-md overflow-hidden">

              {/* Character headers */}
              <div className="grid grid-cols-[1fr_60px_1fr]">
                <CharHeader char={char1} side="left" />
                <div className="flex items-center justify-center border-x border-border/30">
                  <div className="w-8 h-8 rounded-full border border-border/30 bg-white/5 flex items-center justify-center">
                    <Sword className="w-4 h-4 text-muted-foreground/40" />
                  </div>
                </div>
                <CharHeader char={char2} side="right" />
              </div>

              {/* Level & Progress */}
              <SectionLabel>Level &amp; Progress</SectionLabel>
              <StatRow
                label="Level"
                a={Number(char1.character.level)}
                b={Number(char2.character.level)}
                fmtFn={(v) => String(v)}
              />
              <StatRow
                label="Total XP"
                a={char1.experienceTable[0]?.totalExperience ?? 0}
                b={char2.experienceTable[0]?.totalExperience ?? 0}
              />
              <StatRow
                label="XP (30d)"
                a={getMonthXP(char1)}
                b={getMonthXP(char2)}
              />
              <StatRow
                label="Levels (30d)"
                a={getMonthLevels(char1)}
                b={getMonthLevels(char2)}
                fmtFn={(v) => String(v)}
              />
              <StatRow
                label="Avg XP/Day"
                a={Math.round(getMonthXP(char1) / 30)}
                b={Math.round(getMonthXP(char2) / 30)}
              />
              <StatRow
                label="Avg XP/Week"
                a={Math.round(getMonthXP(char1) / 4.3)}
                b={Math.round(getMonthXP(char2) / 4.3)}
              />

              {/* Account */}
              <SectionLabel>Account</SectionLabel>
              <StatRow
                label="Streak"
                a={char1.character.streak ?? 0}
                b={char2.character.streak ?? 0}
                fmtFn={(v) => `${v}d`}
              />
            </div>

            {/* ── XP Timeline chart ── */}
            {chartData.length > 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                  <TrendUp className="h-5 w-5 text-primary" />
                  <h3 className="text-xl font-bold tracking-tight text-white">{t("xpHistoryTitle")}</h3>
                </div>
                <div className="glass-premium p-6 rounded-xl border border-white/10 bg-white/[0.01] h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorChar1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorChar2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--secondary)" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="var(--secondary)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" tick={{ fontSize: 10 }} tickLine={false} />
                      <YAxis
                        stroke="rgba(255,255,255,0.3)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        tickFormatter={(v) =>
                          v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}k` : v
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "rgba(8,9,14,0.9)",
                          borderColor: "rgba(255,255,255,0.1)",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                        labelStyle={{ fontWeight: "bold", color: "#fff", marginBottom: "4px" }}
                      />
                      <Area
                        type="monotone"
                        dataKey={char1.character.name}
                        stroke="var(--primary)"
                        strokeWidth={2}
                        fill="url(#colorChar1)"
                      />
                      <Area
                        type="monotone"
                        dataKey={char2.character.name}
                        stroke="var(--secondary)"
                        strokeWidth={2}
                        fill="url(#colorChar2)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </HydrationBoundaryCustom>
  );
}
