"use client";

import { Skeleton } from "@tibiarise/ui";
import { Link } from "@/i18n/routing";

export interface Character {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  level: number;
  experience?: string;
  streak?: number;
  createdAt?: string;
  updatedAt?: string;
  userId?: string | null;
  verified?: boolean | null;
  verifiedAt?: string | null;
}

interface CharacterGridProps {
  characters: Character[];
  loading?: boolean;
  onAdd?: () => void;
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

export function CharacterGrid({
  characters,
  loading,
  onAdd,
}: CharacterGridProps) {
  if (loading) {
    return (
      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[10px]">
              <Skeleton className="h-14 rounded-sm" />
              <Skeleton className="h-14 rounded-sm" />
            </div>
            <Skeleton className="h-4 w-1/3 mt-1" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {characters.map((character) => (
        <Link
          key={character.id}
          href={`/character/${character.name}`}
          className="block group"
        >
          <div className="bg-paper-2 border border-border rounded-md p-5 hover:border-border-strong transition-colors h-full">
            {/* Header: avatar + name + world */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-sage-light border-2 border-sage-mid flex items-center justify-center font-mono text-[13px] font-medium text-sage flex-shrink-0">
                {getInitials(character.name)}
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-ink truncate group-hover:text-sage transition-colors">
                  {character.name}
                </div>
                <div className="font-mono text-[11px] text-ink-3 truncate">
                  {character.vocation || "Unknown"} · {character.world}
                </div>
              </div>
            </div>

            {/* Metrics row */}
            <div className="grid grid-cols-2 gap-[10px]">
              <div className="bg-paper-3 border border-border rounded-sm px-3 py-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3 mb-1">
                  Level
                </div>
                <div className="text-[24px] font-medium text-ink tracking-[-0.03em] leading-none">
                  {character.level}
                </div>
              </div>
              <div className="bg-paper-3 border border-border rounded-sm px-3 py-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-3 mb-1">
                  Streak
                </div>
                <div className="font-mono text-[18px] font-medium text-sage tracking-[-0.02em] leading-none">
                  {character.streak ?? 0}d
                </div>
              </div>
            </div>

            {/* Vocation badge */}
            <div className="mt-3 pt-3 border-t border-border flex items-center gap-2">
              <span className="font-mono text-[10px] font-medium bg-paper-3 border border-border text-ink-2 px-2 py-1 rounded-full">
                {getVocationShort(character.vocation)}
              </span>
              <span className="font-mono text-[10px] text-ink-3">
                View profile →
              </span>
            </div>
          </div>
        </Link>
      ))}

      {onAdd && (
        <div
          onClick={onAdd}
          className="bg-transparent border border-dashed border-border rounded-md p-5 flex flex-col items-center justify-center gap-2.5 cursor-pointer min-h-[160px] hover:border-border-strong hover:bg-paper-2 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-paper-2 border border-border flex items-center justify-center">
            <svg
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
          <span className="font-sans text-[13px] text-ink-3 text-center leading-snug">
            Adicionar
            <br />
            personagem
          </span>
        </div>
      )}
    </div>
  );
}
