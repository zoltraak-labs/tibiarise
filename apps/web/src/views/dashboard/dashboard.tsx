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
  const _t = useTranslations("Dashboard");

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      {/* Header */}
      <div className="flex items-start justify-between mb-7 pb-6 border-b border-border">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
            Dashboard
          </h1>
          <div className="font-mono text-[12px] text-ink-3">
            Manage all your Tibia characters in one place.
          </div>
        </div>
        <Link href="/dashboard/characters/new">
          <Button className="h-9 px-4 text-[13px] gap-2">
            <Plus className="h-3.5 w-3.5" />
            Add Character
          </Button>
        </Link>
      </div>

      <CharacterGrid characters={characters} />
    </div>
  );
};
