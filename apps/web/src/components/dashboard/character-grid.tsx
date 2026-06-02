"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skull, TrendingUp, Users } from "lucide-react";
import Link from "next/link";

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

const getVocationIcon = (vocation?: string | null) => {
  if (!vocation) return "/assets/vocations/vocations_knight.png";
  const lower = vocation.toLowerCase();
  if (lower.includes("knight")) return "/assets/vocations/vocations_knight.png";
  if (lower.includes("paladin")) return "/assets/vocations/vocations_paladin.png";
  if (lower.includes("sorcerer")) return "/assets/vocations/vocations_sorcerer.png";
  if (lower.includes("druid")) return "/assets/vocations/vocations_druid.png";
  return "/assets/vocations/vocations_knight.png";
};

export function CharacterGrid({ characters }: CharacterGridProps) {
  if (characters.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center p-8 text-center bg-muted/50 border-dashed">
        <Users className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
        <h3 className="text-xl font-semibold">No Characters Found</h3>
        <p className="text-muted-foreground mb-4">
          You haven&apos;t added any characters yet.
        </p>
        <Link
          href="/dashboard/characters/new"
          className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md transition-colors"
        >
          Add Your First Character
        </Link>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {characters.map((character) => (
        <Link
          key={character.id}
          href={`/dashboard/characters/${character.name}`}
          className="block group"
        >
          <Card className="h-full hover:border-primary/50 hover:shadow-soft-primary transition-all duration-300 relative overflow-hidden">
            {/* Subtle ornate background asset */}
            <div 
              className="absolute top-0 right-0 w-16 h-16 opacity-5 dark:opacity-10 pointer-events-none bg-contain bg-no-repeat bg-right-top"
              style={{ backgroundImage: `url('/assets/borders/Panel_ornate.png')` }}
            />
            
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
              <div className="flex items-center gap-3 truncate">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-black/10 dark:bg-white/5 border border-white/10 flex items-center justify-center p-1 shadow-sm">
                  <img
                    src={getVocationIcon(character.vocation)}
                    alt={character.vocation || "Vocation"}
                    className="w-full h-full object-contain filter drop-shadow-sm"
                  />
                </div>
                <CardTitle className="text-lg font-bold truncate group-hover:text-primary transition-colors">
                  {character.name}
                </CardTitle>
              </div>
              <Badge variant="outline" className="font-mono text-xs shrink-0 ml-2">
                {character.world}
              </Badge>
            </CardHeader>
            <CardContent className="relative z-10">
              <div className="text-sm text-muted-foreground mb-4 pl-13">
                {character.vocation || "Unknown Vocation"} • Level{" "}
                {character.level}
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-4">
                <div className="flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  <span>Streak: {character.streak} days</span>
                </div>
                <div className="flex items-center gap-1">
                  <Skull className="h-3 w-3" />
                  <span>View Stats</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
