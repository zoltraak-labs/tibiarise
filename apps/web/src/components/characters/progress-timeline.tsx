"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import moment from "moment";

type TooltipPayloadItem = {
  value: number;
  payload: { date: string; level: number };
};

type CustomTooltipProps = {
  active?: boolean;
  payload?: TooltipPayloadItem[];
};

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-popover border rounded p-2 text-sm shadow-lg">
      <p className="font-bold">{moment(item.payload.date).format("DD MMM")}</p>
      <p>{new Intl.NumberFormat().format(item.value)} XP</p>
      {item.payload.level > 0 && (
        <p className="text-gold">Level {item.payload.level} ⬆</p>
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
    <div className="mt-8">
      <h3 className="text-lg font-bold mb-4">{t("last30Days")}</h3>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart 
          data={chartData} 
          barSize={16}
          margin={{ top: 10, right: 5, left: 5, bottom: 5 }}
        >
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => moment(d).format("DD")}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="oklch(var(--border))" strokeWidth={1.5} />
          <Bar dataKey="xp" radius={[3, 3, 0, 0]}>
            {chartData.map((entry: { isZero: boolean; isNegative: boolean; isBest: boolean }, index: number) => (
              <Cell
                key={index}
                fill={
                  entry.isZero
                    ? "#888888"
                    : entry.isNegative
                    ? "#EF4444" // Crimson red for XP loss/death
                    : entry.isBest
                    ? "#C9A84C"
                    : "#5C57F2"
                }
                opacity={entry.isZero ? 0.3 : 1}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
