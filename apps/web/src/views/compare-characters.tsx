"use client";
import { CharacterCard } from "@/components/compare-characters/character-card";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { HydrationBoundaryCustom } from "@/components/utils/hydration-boundary";
import { useCompareCharacters } from "@/queries/compare-characters.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { zodResolver } from "@hookform/resolvers/zod";
import { XIcon, Swords, TrendingUp, Award, Zap } from "lucide-react";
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

const CharacterCardSkeleton = () => (
  <Card className="w-full glass-premium border border-white/10 bg-white/2 backdrop-blur-md rounded-3xl overflow-hidden animate-pulse">
    <CardHeader className="space-y-4">
      <Skeleton className="h-7 w-40 rounded-xl bg-white/10" />
      <div className="grid gap-2">
        <Skeleton className="h-4 w-12 rounded-lg bg-white/10" />
        <Skeleton className="h-8 w-16 rounded-xl bg-white/10" />
      </div>
      <div className="grid gap-2">
        <Skeleton className="h-4 w-24 rounded-lg bg-white/10" />
        <Skeleton className="h-8 w-36 rounded-xl bg-white/10" />
      </div>
    </CardHeader>
    <CardContent>
      <hr className="my-4 border-white/5" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-32 rounded-lg bg-white/10" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex justify-between items-center">
            <Skeleton className="h-4 w-28 rounded-lg bg-white/10" />
            <Skeleton className="h-4 w-20 rounded-lg bg-white/10" />
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
);

const formSchema = z.object({
  firstCharacter: z.string().min(1, "Name is required"),
  secondCharacter: z.string().min(1, "Name is required"),
});

const TugOfWarBar = ({
  label,
  val1,
  val2,
  val1Formatted,
  val2Formatted,
  higherIsBetter = true,
}: {
  label: string;
  val1: number;
  val2: number;
  val1Formatted: string;
  val2Formatted: string;
  higherIsBetter?: boolean;
}) => {
  const total = val1 + val2;
  const pct1 = total === 0 ? 50 : (val1 / total) * 100;
  
  const isWinner1 = higherIsBetter ? val1 > val2 : val1 < val2;
  const isWinner2 = higherIsBetter ? val2 > val1 : val2 < val1;
  const isTie = val1 === val2;

  return (
    <div className="space-y-2 w-full glass-premium p-5 rounded-2xl border border-white/5 bg-white/[0.01]">
      <div className="flex justify-between items-center text-xs font-bold tracking-wider text-muted-foreground uppercase">
        <span>{label}</span>
      </div>
      <div className="flex justify-between items-end gap-4">
        <div className={`text-base md:text-lg font-black font-mono transition-all duration-300 ${isWinner1 && !isTie ? 'text-[#818CF8] text-lg md:text-xl drop-shadow-[0_0_12px_rgba(129,140,248,0.4)]' : 'text-muted-foreground/60'}`}>
          {val1Formatted}
          {isWinner1 && !isTie && <span className="ml-1 text-xs">👑</span>}
        </div>
        <div className={`text-base md:text-lg font-black font-mono transition-all duration-300 ${isWinner2 && !isTie ? 'text-[#A78BFA] text-lg md:text-xl drop-shadow-[0_0_12px_rgba(167,139,250,0.4)]' : 'text-muted-foreground/60'}`}>
          {isWinner2 && !isTie && <span className="mr-1 text-xs">👑</span>}
          {val2Formatted}
        </div>
      </div>
      <div className="relative h-2.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
        <div
          className="absolute left-0 top-0 h-full bg-gradient-to-r from-[#818CF8]/80 to-[#818CF8] rounded-l-full transition-all duration-500 ease-out"
          style={{ width: `${pct1}%` }}
        />
        <div
          className="absolute right-0 top-0 h-full bg-gradient-to-l from-[#A78BFA]/80 to-[#A78BFA] rounded-r-full transition-all duration-500 ease-out"
          style={{ width: `${100 - pct1}%` }}
        />
        <div
          className="absolute top-0 h-full w-[2px] bg-white drop-shadow-[0_0_4px_#fff] transition-all duration-500 ease-out"
          style={{ left: `${pct1}%` }}
        />
      </div>
    </div>
  );
};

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

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstCharacter: "",
      secondCharacter: "",
    },
  });

  const onSubmit = async (data: any) => {
    setFirstCharacter(data.firstCharacter);
    setSecondCharacter(data.secondCharacter);
  };

  const t = useTranslations("CompareCharactersPage");

  // Format chart data for dual AreaChart comparing past 30 days XP
  const buildChartData = () => {
    if (!characters?.firstCharacter || !characters?.secondCharacter) return [];
    
    const firstExp = characters.firstCharacter.experienceTable || [];
    const secondExp = characters.secondCharacter.experienceTable || [];
    
    const firstReversed = [...firstExp].reverse();
    const secondReversed = [...secondExp].reverse();
    
    const maxDays = Math.max(firstReversed.length, secondReversed.length);
    const count = Math.min(30, maxDays);
    const data = [];
    
    const name1 = characters.firstCharacter.character.name;
    const name2 = characters.secondCharacter.character.name;

    for (let i = 0; i < count; i++) {
      const fItem = firstReversed[firstReversed.length - count + i];
      const sItem = secondReversed[secondReversed.length - count + i];
      
      let dateLabel = `Day ${i + 1}`;
      if (fItem && fItem.date) {
        const d = new Date(fItem.date);
        d.setDate(d.getDate() - 1);
        dateLabel = d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        });
      } else if (sItem && sItem.date) {
        const d = new Date(sItem.date);
        d.setDate(d.getDate() - 1);
        dateLabel = d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        });
      }

      data.push({
        name: dateLabel,
        [name1]: fItem ? Math.max(0, fItem.experience) : 0,
        [name2]: sItem ? Math.max(0, sItem.experience) : 0,
      });
    }
    return data;
  };

  const chartData = buildChartData();

  // Helper values for tug-of-war comparison
  const char1 = characters?.firstCharacter;
  const char2 = characters?.secondCharacter;

  const getMonthXP = (c: any) => {
    if (!c?.experienceTable) return 0;
    return c.experienceTable.reduce((acc: number, curr: any) => acc + curr.experience, 0);
  };

  const getMonthLevels = (c: any) => {
    if (!c?.experienceTable || c.experienceTable.length === 0) return 0;
    return c.experienceTable[0].level - c.experienceTable[c.experienceTable.length - 1].level;
  };

  return (
    <HydrationBoundaryCustom>
      <div className="mx-auto w-full min-h-[85vh] flex flex-col gap-10 container py-6 max-w-6xl">
        <div className="w-full">
          <SharedBreadcrumb
            items={[{ label: "Tools", href: "/tools" }, { label: t("title") }]}
            className="mb-1"
          />
        </div>

        {/* Hero title */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium tracking-wide text-primary uppercase">
            <Swords className="h-3 w-3 animate-pulse" /> Versus Arena
          </div>
          <h2 className="text-3xl md:text-5xl font-black tracking-tight bg-gradient-to-r from-[#818CF8] via-white to-[#A78BFA] bg-clip-text text-transparent drop-shadow-sm">
            {t("title")}
          </h2>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            {t("description")}
          </p>
        </div>

        {/* Sleek comparison form */}
        <div className="w-full max-w-3xl mx-auto glass-premium p-6 md:p-8 rounded-3xl border border-white/10 bg-white/[0.02] shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-[#818CF8]/2 to-[#A78BFA]/2 pointer-events-none" />
          
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
                <FormField
                  control={form.control}
                  name="firstCharacter"
                  render={({ field }) => (
                    <FormItem className="w-full">
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Character One</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-black/30 border-white/10 text-white rounded-2xl py-6 px-4 focus:ring-1 focus:ring-[#818CF8]/50 focus:border-[#818CF8] transition-all hover:bg-black/40"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-rose-400 text-xs" />
                    </FormItem>
                  )}
                />

                <div className="flex justify-center items-center py-2">
                  <div className="h-10 w-10 md:h-12 md:w-12 rounded-full border border-white/10 bg-white/5 backdrop-blur-md flex items-center justify-center text-muted-foreground shadow-inner">
                    <Swords className="h-5 w-5 text-white/60" />
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="secondCharacter"
                  render={({ field }) => (
                    <FormItem className="w-full">
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Character Two</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("form.name.placeholder")}
                          className="bg-black/30 border-white/10 text-white rounded-2xl py-6 px-4 focus:ring-1 focus:ring-[#A78BFA]/50 focus:border-[#A78BFA] transition-all hover:bg-black/40"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-rose-400 text-xs" />
                    </FormItem>
                  )}
                />
              </div>

              <Button 
                type="submit" 
                className="w-full rounded-2xl py-6 bg-gradient-to-r from-[#818CF8] to-[#A78BFA] hover:from-[#818CF8]/90 hover:to-[#A78BFA]/90 text-black font-extrabold hover-lift shadow-lg shadow-[#818CF8]/10"
              >
                {t("form.submit.label")}
              </Button>
            </form>
          </Form>
        </div>

        {/* Result Area */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-5xl mx-auto mt-4">
            <CharacterCardSkeleton />
            <CharacterCardSkeleton />
          </div>
        ) : isError ? (
          <div className="w-full max-w-2xl mx-auto glass-premium p-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 text-rose-200 text-center text-sm">
            {t("error")}
          </div>
        ) : (
          char1 && char2 && (
            <div className="space-y-12 w-full max-w-5xl mx-auto mt-4 animate-fade-in">
              
              {/* Head-to-Head Cards */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6 md:gap-4">
                
                {/* Character 1 Card */}
                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-[#818CF8] to-transparent rounded-[2.1rem] blur-xl opacity-20 group-hover:opacity-40 transition duration-500" />
                  <CharacterCard character={char1} />
                </div>

                {/* VS Badge */}
                <div className="flex justify-center z-10">
                  <div className="h-14 w-14 rounded-full border-2 border-white/15 bg-[#08090E] backdrop-blur-xl flex items-center justify-center font-black text-transparent bg-clip-text bg-gradient-to-r from-[#818CF8] to-[#A78BFA] text-lg shadow-[0_0_20px_rgba(129,140,248,0.2)] animate-pulse">
                    VS
                  </div>
                </div>

                {/* Character 2 Card */}
                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-l from-[#A78BFA] to-transparent rounded-[2.1rem] blur-xl opacity-20 group-hover:opacity-40 transition duration-500" />
                  <CharacterCard character={char2} />
                </div>

              </div>

              {/* Tug of War stats panel */}
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                  <Award className="h-5 w-5 text-primary" />
                  <h3 className="text-xl font-bold tracking-tight text-white">Stat Comparison</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <TugOfWarBar
                    label={t("card.level")}
                    val1={Number(char1.character.level) || 0}
                    val2={Number(char2.character.level) || 0}
                    val1Formatted={String(char1.character.level)}
                    val2Formatted={String(char2.character.level)}
                  />
                  <TugOfWarBar
                    label={t("card.experience")}
                    val1={char1.experienceTable[0]?.totalExperience || 0}
                    val2={char2.experienceTable[0]?.totalExperience || 0}
                    val1Formatted={formatNumberToLocale(char1.experienceTable[0]?.totalExperience)}
                    val2Formatted={formatNumberToLocale(char2.experienceTable[0]?.totalExperience)}
                  />
                  <TugOfWarBar
                    label={`${t("card.xpGained")} (30d)`}
                    val1={getMonthXP(char1)}
                    val2={getMonthXP(char2)}
                    val1Formatted={formatNumberToLocale(getMonthXP(char1))}
                    val2Formatted={formatNumberToLocale(getMonthXP(char2))}
                  />
                  <TugOfWarBar
                    label={`${t("card.levelsGained")} (30d)`}
                    val1={getMonthLevels(char1)}
                    val2={getMonthLevels(char2)}
                    val1Formatted={String(getMonthLevels(char1))}
                    val2Formatted={String(getMonthLevels(char2))}
                  />
                  <TugOfWarBar
                    label={t("card.medianXPByDay")}
                    val1={getMonthXP(char1) / 30}
                    val2={getMonthXP(char2) / 30}
                    val1Formatted={formatNumberToLocale(Math.round(getMonthXP(char1) / 30))}
                    val2Formatted={formatNumberToLocale(Math.round(getMonthXP(char2) / 30))}
                  />
                  <TugOfWarBar
                    label={t("card.medianXPByWeek")}
                    val1={getMonthXP(char1) / 4.3}
                    val2={getMonthXP(char2) / 4.3}
                    val1Formatted={formatNumberToLocale(Math.round(getMonthXP(char1) / 4.3))}
                    val2Formatted={formatNumberToLocale(Math.round(getMonthXP(char2) / 4.3))}
                  />
                </div>
              </div>

              {/* Recharts Dual Timeline Chart */}
              {chartData.length > 1 && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <h3 className="text-xl font-bold tracking-tight text-white">30-Day XP History Comparison</h3>
                  </div>

                  <div className="glass-premium p-6 rounded-3xl border border-white/10 bg-white/[0.01] h-[350px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorChar1" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#818CF8" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#818CF8" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorChar2" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#A78BFA" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#A78BFA" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          stroke="rgba(255,255,255,0.4)" 
                          tick={{ fontSize: 10 }}
                          tickLine={false}
                        />
                        <YAxis 
                          stroke="rgba(255,255,255,0.4)" 
                          tick={{ fontSize: 10 }}
                          tickLine={false}
                          tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
                        />
                        <Tooltip
                          contentStyle={{ 
                            backgroundColor: "rgba(8, 9, 14, 0.9)", 
                            borderColor: "rgba(255, 255, 255, 0.1)",
                            borderRadius: "16px",
                            backdropFilter: "blur(12px)",
                            fontSize: "12px"
                          }}
                          itemStyle={{ fontSize: "12px" }}
                          labelStyle={{ fontWeight: "bold", color: "#fff", marginBottom: "4px" }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey={char1.character.name} 
                          stroke="#818CF8" 
                          strokeWidth={2.5}
                          fillOpacity={1} 
                          fill="url(#colorChar1)" 
                        />
                        <Area 
                          type="monotone" 
                          dataKey={char2.character.name} 
                          stroke="#A78BFA" 
                          strokeWidth={2.5}
                          fillOpacity={1} 
                          fill="url(#colorChar2)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

            </div>
          )
        )}
      </div>
    </HydrationBoundaryCustom>
  );
}

