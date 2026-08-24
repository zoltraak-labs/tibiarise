"use client";

import { Crown, type Icon as PhosphorIcon, Users } from "@phosphor-icons/react";
import { Card } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

interface HomeDashboardProps {
  stats: {
    topGainers: {
      id: string;
      characterName: string;
      value: number;
      level: number;
    }[];
    topLevel: {
      characterName: string;
      level: number;
      vocation: string;
    } | null;
    totalCharacters: number;
    recentHunts: {
      id: string;
      characterName: string;
      huntName: string;
      profit: number;
      timeAgo: Date;
    }[];
    totalProfit: number;
  };
}

function DashCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card radius="md" padding="md" className={className}>
      {children}
    </Card>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[15px] font-medium tracking-[-0.015em] text-foreground mb-0.5">
      {children}
    </div>
  );
}

function CardSub({ children }: { children: React.ReactNode }) {
  return <div className="text-[12px] text-ink font-mono mb-4">{children}</div>;
}

function IconBox({ icon: Icon }: { icon: PhosphorIcon }) {
  return (
    <div className="w-[34px] h-[34px] rounded-[var(--radius-sm)] bg-muted/50 flex items-center justify-center mb-3">
      <Icon size={16} className="text-ink/60" />
    </div>
  );
}

function Initials({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="w-[26px] h-[26px] rounded-full bg-sage-light border border-sage-mid/60 flex items-center justify-center font-mono text-[9px] font-medium text-sage flex-shrink-0">
      {initials}
    </div>
  );
}

export function HomeDashboard({ stats }: HomeDashboardProps) {
  const t = useTranslations("Homepage.Bento");
  const locale = useLocale();

  return (
    <section
      className="px-4 py-8 sm:px-6 lg:px-8"
      aria-label={t("sectionLabel")}
    >
      <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
        <DashCard className="md:col-span-2">
          <CardTitle>{t("risingStars.title")}</CardTitle>
          <CardSub>{t("risingStars.subtitle")}</CardSub>

          <div>
            {stats.topGainers.length > 0 ? (
              stats.topGainers.map((char, i) => (
                <div
                  key={char.id}
                  className="flex items-center gap-3 py-2.5 border-b border-border/50 last:border-b-0"
                >
                  <div className="font-mono text-[11px] text-ink/50 w-4 text-center flex-shrink-0">
                    {i + 1}
                  </div>
                  <Initials name={char.characterName} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-foreground truncate">
                      {char.characterName}
                    </div>
                    <div className="text-[11px] text-ink font-mono">
                      {t("level", { level: char.level })}
                    </div>
                  </div>
                  <div className="font-mono text-[12px] font-medium text-sage bg-sage-light px-2.5 py-1 rounded-full whitespace-nowrap flex-shrink-0">
                    +{char.value.toLocaleString(locale)} xp
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-center text-sm text-ink">
                {t("empty")}
              </div>
            )}
          </div>

          <Link
            href="/world"
            className="inline-flex items-center gap-1 mt-3.5 text-[12px] font-mono text-sage hover:underline"
          >
            {t("risingStars.cta")} →
          </Link>
        </DashCard>

        <div className="flex flex-col gap-[14px]">
          <DashCard>
            <IconBox icon={Crown} />
            <CardTitle>{t("topLevel.title")}</CardTitle>
            <CardSub>{t("topLevel.subtitle")}</CardSub>
            {stats.topLevel ? (
              <>
                <div className="mb-1 mt-2 text-[40px] font-light leading-none tracking-[-0.04em] text-foreground">
                  <strong className="font-medium">
                    {stats.topLevel.level}
                  </strong>
                </div>
                <div className="mt-1.5 text-[13px] font-medium text-foreground">
                  {stats.topLevel.characterName}
                </div>
                <div className="font-mono text-[11px] text-ink">
                  {stats.topLevel.vocation}
                </div>
              </>
            ) : (
              <div className="text-lg text-ink">—</div>
            )}
          </DashCard>

          <DashCard className="flex min-h-[116px] flex-col justify-between">
            <div className="flex items-start justify-between">
              <CardTitle>{t("community.title")}</CardTitle>
              <Users size={18} className="mt-0.5 flex-shrink-0 text-ink/40" />
            </div>
            <div>
              <div className="my-2 text-[34px] font-light leading-none tracking-[-0.04em] text-foreground">
                <strong className="font-medium">
                  {stats.totalCharacters.toLocaleString(locale)}
                </strong>
              </div>
              <div className="font-mono text-[11px] text-ink">
                {t("community.subtitle")}
              </div>
            </div>
          </DashCard>
        </div>
      </div>
    </section>
  );
}
