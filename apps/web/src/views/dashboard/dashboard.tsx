"use client";

import { PlusIcon as Plus } from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import {
  type Character,
  CharacterGrid,
} from "@/components/dashboard/character-grid";
import { Link } from "@/i18n/routing";

interface DashboardViewProps {
  characters: Character[];
}

export const DashboardView = ({ characters }: DashboardViewProps) => {
  const t = useTranslations("Dashboard.Home");

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      {/* Header */}
      <div className="flex items-start justify-between mb-7 pb-6 border-b border-border">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
            {t("title")}
          </h1>
          <div className="font-mono text-[12px] text-ink-3">
            {t("subtitle")}
          </div>
        </div>
        {characters.length > 0 && (
          <Link href="/dashboard/characters">
            <Button className="h-9 px-4 text-[13px] gap-2">
              <Plus className="h-3.5 w-3.5" />
              {t("addCharacter")}
            </Button>
          </Link>
        )}
      </div>

      {characters.length === 0 ? (
        <div className="rounded-md border border-dashed border-border-strong bg-paper-2 px-6 py-14 flex flex-col items-center text-center gap-5">
          <h2 className="text-[18px] font-medium tracking-[-0.015em] text-ink">
            {t("empty.title")}
          </h2>
          <p className="font-mono text-[12px] text-ink-3 max-w-[380px]">
            {t("empty.description")}
          </p>
          <ol className="space-y-1.5 mb-1">
            <li className="font-mono text-[11px] text-ink-3">
              <span className="mr-1.5">1.</span>
              {t("empty.step1")}
            </li>
            <li className="font-mono text-[11px] text-ink-3">
              <span className="mr-1.5">2.</span>
              {t("empty.step2")}
            </li>
            <li className="font-mono text-[11px] text-ink-3">
              <span className="mr-1.5">3.</span>
              {t("empty.step3")}
            </li>
          </ol>
          <Button
            asChild
            variant="accent"
            className="h-10 px-5 text-[13px] gap-2"
          >
            <Link href="/dashboard/characters">
              <Plus className="h-3.5 w-3.5" />
              {t("empty.cta")}
            </Link>
          </Button>
        </div>
      ) : (
        <CharacterGrid characters={characters} />
      )}
    </div>
  );
};
