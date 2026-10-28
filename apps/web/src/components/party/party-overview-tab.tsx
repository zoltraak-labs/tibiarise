"use client";

import { useLocale, useTranslations } from "next-intl";
import { CountUp } from "@/components/shared/count-up";
import type { AppLocale } from "@/lib/format";
import type { Party } from "@/queries/party.queries";
import { formatShortDate } from "./party-format";
import { PartyMembersCard } from "./party-members-card";

interface PartyOverviewTabProps {
  party: Party;
  isOwner: boolean;
  sessionCount?: number;
}

export function PartyOverviewTab({
  party,
  isOwner,
  sessionCount,
}: PartyOverviewTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage.panel");
  const locale = useLocale() as AppLocale;

  const stats = [
    {
      label: t("stats.members"),
      value: String(party.members.length),
      amount: party.members.length,
    },
    {
      label: t("stats.sessions"),
      value: sessionCount != null ? String(sessionCount) : "—",
      amount: sessionCount ?? undefined,
    },
    {
      label: t("stats.world"),
      value: party.members[0]?.character.world ?? "—",
      amount: undefined,
    },
    {
      label: t("stats.created"),
      value: formatShortDate(party.createdAt, locale),
      amount: undefined,
    },
  ];

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            data-reveal=""
            className="rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]"
          >
            <div className="text-[13px] text-ink-3">{s.label}</div>
            <div
              className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-[-0.015em] text-ink"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {s.amount !== undefined ? (
                <CountUp value={s.amount} format={String} />
              ) : (
                s.value
              )}
            </div>
          </div>
        ))}
      </section>
      <PartyMembersCard party={party} isOwner={isOwner} />
    </>
  );
}
