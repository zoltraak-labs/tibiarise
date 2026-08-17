import {
  ChartBarIcon as ChartBar,
  ClockIcon as Clock,
  CoinsIcon as Coins,
  TrophyIcon as Trophy,
} from "@phosphor-icons/react";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { profitHistoryStore } from "@/stores/profit-history.store";
import { ProfitManagerCard } from "./card";

function fmtMinutes(totalMins: number) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const ProfitManagerCards = () => {
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const { history } = useAtomValue(profitHistoryStore);

  const totalProfit =
    history?.reduce((acc, entry) => acc + (Number(entry.netProfit) || 0), 0) ||
    0;

  const totalHunts = history?.length || 0;

  const bestProfit =
    history?.reduce((max, entry) => {
      const netProfit = Number(entry.netProfit);
      return netProfit > max ? netProfit : max;
    }, 0) || 0;

  const bestProfitHunt = history?.find(
    (entry) => Number(entry.netProfit) === bestProfit,
  );

  const avgPerHunt = totalHunts > 0 ? Math.round(totalProfit / totalHunts) : 0;

  const totalMinutes =
    history?.reduce(
      (acc, entry) => acc + (Number(entry.huntDuration) || 0),
      0,
    ) || 0;

  return (
    <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[14px]">
      <ProfitManagerCard
        title={t("profitCards.totalProfit.title")}
        icon={<Coins size={18} />}
        highlight={String(totalProfit)}
        note={t("profitCards.totalProfit.note", { totalHunts })}
      />
      <ProfitManagerCard
        title={t("profitCards.bestProfit.title")}
        icon={<Trophy size={18} />}
        highlight={String(bestProfit)}
        note={t("profitCards.bestProfit.note", {
          hunt: bestProfitHunt?.huntName || "N/A",
        })}
        variant="profit"
      />
      <ProfitManagerCard
        title="Avg per Hunt"
        icon={<ChartBar size={18} />}
        highlight={String(avgPerHunt)}
        note="last 30 days"
        variant="neutral"
      />
      <ProfitManagerCard
        title="Time Hunted"
        icon={<Clock size={18} />}
        highlight="0"
        rawLabel={fmtMinutes(totalMinutes)}
        note={`${totalHunts} sessions`}
        variant="neutral"
      />
    </div>
  );
};
