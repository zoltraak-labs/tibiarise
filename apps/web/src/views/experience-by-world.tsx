"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { ExperienceByWorldTable } from "@/components/experience-by-world/experience-by-world-table";
import { SearchBarExperienceByWorld } from "@/components/experience-by-world/search-bar";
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
  const hasData = Boolean(ranking?.topGainers.length);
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
        <div className="min-h-dvh px-4 sm:px-8 py-6 pb-12">
          <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
            <Link href="/" className="text-sage hover:underline">
              Home
            </Link>
            <span>›</span>
            <span>{t("title")}</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 mb-6 border-b border-border">
            <div>
              <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
                {t("title")}
              </h1>
              <p className="font-mono text-[12px] text-ink-3">
                {t("subtitle")}
              </p>
            </div>
            <SearchBarExperienceByWorld />
          </div>

          {invalid && (
            <p className="mb-6 text-sm text-ink-3">{t("invalidState")}</p>
          )}

          {hasData && ranking && leader && (
            <section
              className="mb-6 space-y-3"
              aria-labelledby="ranking-answer"
            >
              <h2 id="ranking-answer" className="text-lg font-medium text-ink">
                {t("answerTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-ink-2">
                {t("answer", {
                  name: leader.characterName,
                  world: ranking.world,
                  period: t(`periods.${ranking.period.type}`),
                  xp: new Intl.NumberFormat(locale).format(
                    leader.experienceGained,
                  ),
                })}
              </p>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary" size="sm">
                    {t("methodologyButton")}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{t("methodologyTitle")}</DialogTitle>
                  </DialogHeader>
                  <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                    <div>
                      <dt className="font-medium text-ink">
                        {t("methodologyTitle")}
                      </dt>
                      <dd className="text-ink-3">{t("methodology")}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-ink">
                        {t("cutoffTitle")}
                      </dt>
                      <dd className="text-ink-3">
                        {t("cutoff", {
                          start: formatDate(ranking.period.startDate),
                          end: formatDate(ranking.period.endDate),
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-ink">
                        {t("freshnessTitle")}
                      </dt>
                      <dd className="text-ink-3">
                        {ranking.updatedAt
                          ? t("freshness", {
                              date: formatDate(ranking.updatedAt),
                            })
                          : t("freshnessUnknown")}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-ink">
                        {t("limitationsTitle")}
                      </dt>
                      <dd className="text-ink-3">{t("limitations")}</dd>
                    </div>
                  </dl>
                </DialogContent>
              </Dialog>
            </section>
          )}

          <ExperienceByWorldTable />
          <PartnershipCard placement="world-ranking" className="mt-6" />
        </div>
      </Suspense>
    </WorldRankingProvider>
  );
}
