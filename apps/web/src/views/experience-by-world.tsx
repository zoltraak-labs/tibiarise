"use client";

import { Info, X } from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { ExperienceByWorldTable } from "@/components/experience-by-world/experience-by-world-table";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { Link } from "@/i18n/routing";
import type { ExperienceByWorld as Ranking } from "@/models/experience-by-world.model";
import { WorldRankingProvider } from "@/queries/experience-by-world.queries";

export default function ExperienceByWorld({
  locale,
  world,
  period,
  ranking,
  invalid,
}: {
  locale: string;
  world: string;
  period: string;
  ranking: Ranking | null;
  invalid: boolean;
}) {
  const t = useTranslations("ExperienceByWorldPage");
  const leader = ranking?.topGainers[0];
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(value));

  return (
    <WorldRankingProvider world={world} period={period} initialData={ranking}>
      <Suspense>
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-[72px] pt-2 sm:px-8">
          <nav
            aria-label={t("breadcrumbLabel")}
            className="flex items-center gap-1.5 px-1 pt-2 text-[13px] text-ink-2"
          >
            <Link href="/" className="hover:underline">
              {t("breadcrumbHome")}
            </Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page" className="text-ink">
              {t("title")}
            </span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-4 px-1 pb-1 pt-2">
            <div>
              <h1
                className="font-display text-[clamp(34px,5vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {t("title")}
              </h1>
              <p className="mt-1 text-ink-2">{t("subtitle")}</p>
            </div>

            {ranking && leader && (
              <Dialog.Root>
                <Dialog.Trigger asChild>
                  <button
                    type="button"
                    className="press inline-flex h-11 items-center gap-2 rounded-full bg-paper-3 px-4 text-[13px] text-ink hover:bg-paper-4"
                  >
                    <Info size={14} aria-hidden="true" />
                    {t("methodologyButton")}
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
                  <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col gap-5 overflow-y-auto rounded-l-[32px] bg-paper-2 p-7 shadow-[var(--shadow-lg)] duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right motion-reduce:animate-none">
                    <div className="flex items-start justify-between gap-4">
                      <Dialog.Title
                        className="font-display text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink"
                        style={{
                          fontVariationSettings: "'SOFT' 100, 'opsz' 144",
                        }}
                      >
                        {t("methodologyButton")}
                      </Dialog.Title>
                      <Dialog.Close
                        aria-label={t("methodologyClose")}
                        className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-paper-3 hover:text-ink"
                      >
                        <X size={18} aria-hidden="true" />
                      </Dialog.Close>
                    </div>
                    <Dialog.Description className="text-sm leading-relaxed text-ink-2">
                      {t("answer", {
                        name: leader.characterName,
                        world: ranking.world,
                        period: t(`periods.${ranking.period.type}`),
                        xp: new Intl.NumberFormat(locale).format(
                          leader.experienceGained,
                        ),
                      })}
                    </Dialog.Description>
                    <dl className="grid gap-3 text-sm">
                      {(
                        [
                          ["methodologyTitle", t("methodology")],
                          [
                            "cutoffTitle",
                            t("cutoff", {
                              start: formatDate(ranking.period.startDate),
                              end: formatDate(ranking.period.endDate),
                            }),
                          ],
                          [
                            "freshnessTitle",
                            ranking.updatedAt
                              ? t("freshness", {
                                  date: formatDate(ranking.updatedAt),
                                })
                              : t("freshnessUnknown"),
                          ],
                          ["limitationsTitle", t("limitations")],
                        ] as const
                      ).map(([title, body]) => (
                        <div
                          key={title}
                          className="rounded-[20px] bg-paper-3 p-4"
                        >
                          <dt className="font-semibold text-ink">{t(title)}</dt>
                          <dd className="mt-1 text-ink-2">{body}</dd>
                        </div>
                      ))}
                    </dl>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}
          </div>

          {invalid && <p className="text-sm text-ink-2">{t("invalidState")}</p>}

          <ExperienceByWorldTable />
          <PartnershipCard placement="world-ranking" />
        </div>
      </Suspense>
    </WorldRankingProvider>
  );
}
