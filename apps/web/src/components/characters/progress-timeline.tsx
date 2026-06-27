"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { useTranslations } from "next-intl";
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import moment from "moment";
import { Card } from "@tibiarise/ui";

type TooltipPayloadItem = { value: number; payload: { date: string; level: number } };
type CustomTooltipProps = { active?: boolean; payload?: TooltipPayloadItem[] };

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-card border border-border/60 rounded-[var(--radius-sm)] px-3 py-2 text-[12px] shadow-sm">
      <p className="font-mono font-medium text-foreground mb-0.5">{moment(item.payload.date).format("DD MMM")}</p>
      <p className="font-mono text-sage">{new Intl.NumberFormat().format(item.value)} XP</p>
      {item.payload.level > 0 && (
        <p className="font-mono text-muted-foreground text-[10px] mt-0.5">lv. {item.payload.level} ↑</p>
      )}
    </div>
  );
}

export function ProgressTimeline() {
  const { data, isLoading } = useGetCharacterData();
  const t = useTranslations("CharacterPage");

  if (isLoading || !data) return null;

  const last30 = data.experienceTable.slice(0, 30).reverse();
  const maxXP = Math.max(...last30.map((e: { experience: number }) => e.experience));

  const chartData = last30.map((entry: { date: string; experience: number; level: number }) => ({
    date: moment(entry.date).subtract(1, "day").toISOString(),
    xp: entry.experience,
    level: entry.level,
    isZero: entry.experience === 0,
    isNegative: entry.experience < 0,
    isBest: entry.experience === maxXP && maxXP > 0,
  }));

  return (
    <Card radius="md" padding="md">
      <div className="text-[15px] font-medium text-foreground mb-4">{t("last30Days")}</div>
      <div className="overflow-x-auto">
        <div style={{ minWidth: 560 }}>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={chartData} barSize={14} margin={{ top: 4, right: 2, left: 2, bottom: 4 }}>
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => moment(d).format("DD")}
                tick={{ fontSize: 9, fontFamily: "var(--font-mono)", fill: "var(--color-ink-4, #888)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
              <ReferenceLine y={0} stroke="var(--border-color, oklch(var(--border)))" strokeWidth={1} />
              <Bar dataKey="xp" radius={[2, 2, 0, 0]}>
                {chartData.map((entry: { isZero: boolean; isNegative: boolean; isBest: boolean }, index: number) => (
                  <Cell
                    key={index}
                    fill={
                      entry.isZero ? "var(--color-paper-3, #e8e5e0)" :
                      entry.isNegative ? "#EF4444" :
                      entry.isBest ? "var(--color-sage, #4A6741)" :
                      "var(--color-sage-mid, #7AAD6E)"
                    }
                    opacity={entry.isZero ? 0.4 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}
