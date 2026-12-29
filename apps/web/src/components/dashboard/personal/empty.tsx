"use client";

import { extractSessionData } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";
import { useAddProfitEntry } from "@/queries/profit-manager.queries";
import { Panel, PRIMARY, SECONDARY, useFormat } from "./shared";

/** Leads with pasting a Hunt Analyser; saved by the profit form's own route. */
export function EmptyHero({ characterId }: { characterId: string }) {
  const t = useTranslations("Dashboard.Personal.empty");
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const add = useAddProfitEntry();
  // The parser logs what it cannot read, so half-typed text never reaches it.
  const session =
    /From \d{4}-/.test(text) && text.includes("Balance:")
      ? extractSessionData(text)
      : null;
  const invalid = text.trim() !== "" && !session;

  return (
    <Panel aria-labelledby="start">
      <form
        className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12"
        onSubmit={(event) => {
          event.preventDefault();
          if (!session) return;
          add.mutate(
            {
              characterId,
              huntName: "",
              huntDate: session.date,
              huntDuration: session.duration,
              xpGained: session.xpGained ?? undefined,
              profit: session.grossProfit,
              preyCardsUsed: "0",
              boostsValue: "0",
            },
            { onSuccess: () => router.refresh() },
          );
        }}
      >
        <div>
          <p className="text-[13px] font-medium text-brand-text">
            {t("eyebrow")}
          </p>
          <h2
            id="start"
            className="mt-2 text-balance text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[42px]"
          >
            {t("title")}
          </h2>
          <p className="mt-3 max-w-[46ch] text-[15px] text-ink-2">
            {t("body")}
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={!session || add.isPending}
              className={PRIMARY}
            >
              {t("save")}
            </button>
            <Link href="/dashboard/profit-manager" className={SECONDARY}>
              {t("manual")}
            </Link>
          </div>
        </div>
        <div>
          <label htmlFor={id} className="sr-only">
            {t("paste")}
          </label>
          <textarea
            id={id}
            rows={7}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={`${t("paste")}\n\nSession data: From 2026-12-26, 19:02:11 to 2026-12-26, 20:31:40\nSession: 01:29h\nXP Gain: …`}
            aria-invalid={invalid}
            aria-describedby={`${id}-help`}
            className={cn(
              "w-full resize-none rounded-[20px] border-[1.5px] border-dashed border-ink-4 bg-paper-3 p-5 text-sm text-ink outline-none placeholder:text-ink-2 focus-visible:border-brand",
              invalid && "border-danger",
            )}
          />
          <p
            id={`${id}-help`}
            className={cn(
              "mt-2 text-xs",
              invalid ? "text-danger" : "text-ink-2",
            )}
          >
            {t(invalid ? "invalid" : "where")}
          </p>
        </div>
      </form>
    </Panel>
  );
}

export function EmptyStats({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.empty");
  const footer = useTranslations("Dashboard.Personal.footer");
  const format = useFormat();
  const stats = [
    {
      label: t("level"),
      value: format.number(data.level),
      detail: data.highscore
        ? t("levelHighscore", { world: data.character.world })
        : t("levelConfirmed"),
    },
    data.achievements && {
      label: footer("achievements"),
      value: footer("points", {
        points: format.number(data.achievements.points),
      }),
      detail: footer("titles", { count: data.achievements.titles }),
    },
    {
      label: t("tracked"),
      value: t("days", { count: data.trackedDays }),
      detail: t(data.highscore ? "trackedXp" : "trackedLevel"),
    },
  ].filter((stat) => !!stat);

  return (
    <dl className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-[20px] bg-paper-2 p-5 shadow-[var(--shadow)]"
        >
          <dt className="text-[13px] text-ink-2">{stat.label}</dt>
          <dd className="text-2xl font-semibold text-ink">{stat.value}</dd>
          <dd className="text-xs text-ink-2">{stat.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EmptyNext({ onGoal }: { onGoal: () => void }) {
  const t = useTranslations("Dashboard.Personal.empty");
  const levels = useTranslations("Dashboard.Personal.levels");
  const footer = useTranslations("Dashboard.Personal.footer");
  const cards = [
    {
      title: t("goalTitle"),
      body: t("goalBody"),
      action: (
        <button type="button" onClick={onGoal} className={SECONDARY}>
          {levels("setGoal")}
        </button>
      ),
    },
    {
      title: t("companionTitle"),
      body: t("companionBody"),
      action: (
        <Link href="/companion" className={SECONDARY}>
          {t("companionCta")}
        </Link>
      ),
    },
    {
      title: t("partyTitle"),
      body: t("partyBody"),
      action: (
        <Link href="/dashboard/party" className={SECONDARY}>
          {footer("createParty")}
        </Link>
      ),
    },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.title}
          className="flex flex-col items-start gap-2 rounded-[20px] bg-paper-2 p-6 shadow-[var(--shadow)]"
        >
          <h3 className="text-base font-semibold text-ink">{card.title}</h3>
          <p className="flex-1 text-[13px] text-ink-2">{card.body}</p>
          {card.action}
        </div>
      ))}
    </div>
  );
}
