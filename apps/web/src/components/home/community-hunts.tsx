import { getLocale, getTranslations } from "next-intl/server";
import { type AppLocale, formatGoldKk } from "@/lib/format";
import { HuntTime } from "./hunt-time";

interface Hunt {
  id: string;
  characterName: string;
  huntName: string | null;
  profit: number;
  timeAgo: Date | string;
}

/** "Hunts da comunidade": recent shared Profit Manager entries in a plain grid. */
export async function CommunityHunts({
  hunts,
  totalProfit,
}: {
  hunts: Hunt[];
  totalProfit: number;
}) {
  const t = await getTranslations("Homepage.hunts");
  const locale = (await getLocale()) as AppLocale;
  if (hunts.length === 0) return null;

  return (
    <section
      aria-labelledby="home-hunts"
      data-reveal=""
      className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2
            id="home-hunts"
            className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">{t("subtitle")}</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-tint px-3 py-1.5 text-[13px] text-brand-text">
          <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
          {t("total", { amount: formatGoldKk(totalProfit, locale) })}
        </span>
      </div>
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
        {hunts.slice(0, 6).map((hunt) => (
          <li key={hunt.id} className="rounded-[20px] bg-paper-3 px-4 py-3.5">
            <div className="truncate text-sm font-semibold text-ink">
              {hunt.huntName ?? t("untitled")}
            </div>
            <div className="truncate text-xs text-ink-2">
              {hunt.characterName} · <HuntTime at={hunt.timeAgo} />
            </div>
            <div
              className={
                hunt.profit >= 0
                  ? "mt-2 text-xl font-semibold tracking-[-0.02em] text-brand-text"
                  : "mt-2 text-xl font-semibold tracking-[-0.02em] text-danger"
              }
            >
              {hunt.profit > 0 ? "+" : ""}
              {formatGoldKk(hunt.profit, locale)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
