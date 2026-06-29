"use client";

import { Button } from "@tibiarise/ui";
import { Link } from "@/i18n/routing";
import type { Party } from "@/queries/party.queries";
import { useTranslations } from "next-intl";
import { Skeleton } from "@tibiarise/ui";

export function PartyCardSkeleton() {
  return (
    <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-[18px] w-1/3 rounded-md" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <Skeleton className="h-[11px] w-2/3 rounded-md" />
      <div className="flex -space-x-2 py-1">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="w-7 h-7 rounded-full ring-2 ring-background" />
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-[var(--radius-sm)]" />
    </div>
  );
}

interface PartyCardProps {
  party: Party;
}

export function PartyCard({ party }: PartyCardProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");

  return (
    <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5 hover:border-border transition-colors">
      {/* Name + public badge */}
      <div className="flex items-center justify-between mb-3">
        <div className="text-[17px] font-medium tracking-[-0.015em] text-foreground">
          {party.name}
        </div>
        {party.isPublic && (
          <span className="font-mono text-[10px] bg-sage-light text-sage border border-sage-mid/40 px-2.5 py-1 rounded-full font-medium tracking-[0.06em]">
            {t("publicBadge")}
          </span>
        )}
      </div>

      {/* Metadata */}
      <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-3">
        <span>{party.members.length} {party.members.length === 1 ? "member" : "members"}</span>
      </div>

      {/* Avatar stack */}
      <div className="flex mb-4">
        {party.members.slice(0, 5).map((member, i) => (
          <div
            key={member.id}
            title={member.character.name}
            className="w-7 h-7 rounded-full bg-sage-light border-2 border-background flex items-center justify-center font-mono text-[10px] font-medium text-sage relative"
            style={{ marginLeft: i === 0 ? 0 : -8, zIndex: party.members.length - i }}
          >
            {member.character.name.charAt(0).toUpperCase()}
          </div>
        ))}
        {party.members.length > 5 && (
          <div
            className="w-7 h-7 rounded-full bg-muted border-2 border-background flex items-center justify-center font-mono text-[9px] text-muted-foreground"
            style={{ marginLeft: -8 }}
          >
            +{party.members.length - 5}
          </div>
        )}
      </div>

      {/* View button */}
      <Link href={`/dashboard/party/${party.id}`}>
        <Button className="w-full font-sans text-[13px] font-medium bg-foreground text-background rounded-[var(--radius-sm)] py-2.5 cursor-pointer hover:opacity-90 transition-opacity">
          {t("buttons.viewParty")}
        </Button>
      </Link>
    </div>
  );
}
