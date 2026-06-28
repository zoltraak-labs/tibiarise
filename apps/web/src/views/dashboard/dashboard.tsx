"use client";

import {
  Character,
  CharacterGrid,
} from "@/components/dashboard/character-grid";
import { Button } from "@tibiarise/ui";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

interface DashboardViewProps {
  characters: Character[];
}

export const DashboardView = ({ characters }: DashboardViewProps) => {
  const t = useTranslations("Dashboard");

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      {/* Header */}
      <div className="flex items-start justify-between mb-7">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em] text-foreground mb-1">
            Dashboard
          </h1>
          <div className="font-mono text-[12px] text-muted-foreground">
            Manage all your Tibia characters in one place.
          </div>
        </div>
        <Link href="/dashboard/characters/new">
          <Button className="h-9 px-4 rounded-[var(--radius-sm)] bg-foreground text-background hover:bg-foreground/90 text-[13px] font-medium gap-2">
            <Plus className="h-3.5 w-3.5" />
            Add Character
          </Button>
        </Link>
      </div>

      <CharacterGrid characters={characters} />
    </div>
  );
};
