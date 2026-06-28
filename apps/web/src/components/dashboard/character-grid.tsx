"use client";

import { Link } from "@/i18n/routing";

export interface Character {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  level: number;
  experience: string;
  streak: number;
  createdAt: string;
  updatedAt: string;
  userId?: string | null;
  verified?: boolean | null;
  verifiedAt?: string | null;
}

interface CharacterGridProps {
  characters: Character[];
}

function getVocationShort(vocation?: string | null) {
  if (!vocation) return "?";
  const v = vocation.toLowerCase();
  if (v.includes("knight")) return "EK";
  if (v.includes("paladin")) return "RP";
  if (v.includes("sorcerer")) return "MS";
  if (v.includes("druid")) return "ED";
  return vocation.charAt(0).toUpperCase();
}

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function CharacterGrid({ characters }: CharacterGridProps) {
  if (characters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 border border-dashed border-border/60 rounded-[var(--radius-md)] bg-card/20 text-center">
        <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" className="text-muted-foreground/40">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <div>
          <p className="text-[14px] font-medium text-foreground mb-1">No Characters Found</p>
          <p className="font-mono text-[12px] text-muted-foreground max-w-xs mx-auto">
            You haven&apos;t added any characters yet.
          </p>
        </div>
        <Link
          href="/dashboard/characters/new"
          className="font-sans text-[13px] font-medium bg-foreground text-background px-5 py-2.5 rounded-[var(--radius-sm)] hover:opacity-90 transition-opacity"
        >
          Add Your First Character
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {characters.map((character) => (
        <Link
          key={character.id}
          href={`/dashboard/characters/${character.name}`}
          className="block group"
        >
          <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5 hover:border-border transition-colors h-full">
            {/* Header: avatar + name + world */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-sage-light border border-sage-mid/60 flex items-center justify-center font-mono text-[13px] font-medium text-sage flex-shrink-0">
                {getInitials(character.name)}
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-foreground truncate group-hover:text-sage transition-colors">
                  {character.name}
                </div>
                <div className="font-mono text-[11px] text-muted-foreground truncate">
                  {character.vocation || "Unknown"} · {character.world}
                </div>
              </div>
            </div>

            {/* Metrics row */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/30 rounded-[var(--radius-sm)] px-3 py-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground mb-1">Level</div>
                <div className="font-mono text-[18px] font-medium text-foreground tracking-[-0.02em] leading-none">
                  {character.level}
                </div>
              </div>
              <div className="bg-muted/30 rounded-[var(--radius-sm)] px-3 py-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground mb-1">Streak</div>
                <div className="font-mono text-[18px] font-medium text-sage tracking-[-0.02em] leading-none">
                  {character.streak}d
                </div>
              </div>
            </div>

            {/* Vocation badge */}
            <div className="mt-3 pt-3 border-t border-border/40 flex items-center gap-2">
              <span className="font-mono text-[10px] font-medium bg-muted/50 text-muted-foreground px-2 py-1 rounded-full">
                {getVocationShort(character.vocation)}
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">View profile →</span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
