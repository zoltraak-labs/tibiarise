"use client";

import { Button, Skeleton } from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { InviteDialog } from "@/components/party/invite-dialog";
import { Link } from "@/i18n/routing";
import { isPartyOwner } from "@/lib/party-ownership";
import type { Party } from "@/queries/party.queries";

export function PartyCardSkeleton() {
  return (
    <div className="bg-paper-2 border border-border rounded-md p-5 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-[18px] w-1/3 rounded-sm" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <Skeleton className="h-[11px] w-2/3 rounded-sm" />
      <div className="flex -space-x-2 py-1">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton
            key={idx}
            className="w-7 h-7 rounded-full ring-2 ring-paper-3"
          />
        ))}
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-10 flex-1 rounded-sm" />
        <Skeleton className="h-10 w-20 rounded-sm" />
      </div>
    </div>
  );
}

interface PartyCardProps {
  party: Party;
}

export function PartyCard({ party }: PartyCardProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const session = useSession();
  const [showInvite, setShowInvite] = useState(false);

  // Only the leader can generate invite links, so members who merely joined the
  // party never see a button that the server action would reject.
  const isOwner = isPartyOwner(party, session.data?.user?.email);

  return (
    <div className="bg-paper-2 border border-border rounded-md p-5 hover:border-border-strong transition-colors">
      {/* Name + public badge */}
      <div className="flex items-center justify-between mb-3">
        <div className="text-[17px] font-medium tracking-[-0.015em] text-ink">
          {party.name}
        </div>
        {party.isPublic && (
          <span className="font-mono text-[10px] bg-sage-light text-sage border border-sage-mid px-2.5 py-1 rounded-full font-medium tracking-[0.06em]">
            {t("publicBadge")}
          </span>
        )}
      </div>

      {/* Metadata */}
      <div className="font-mono text-[11px] text-ink-3 mb-3 flex items-center gap-3">
        <span>
          {party.members.length}{" "}
          {party.members.length === 1 ? "member" : "members"}
        </span>
      </div>

      {/* Avatar stack */}
      <div className="flex mb-4">
        {party.members.slice(0, 5).map((member, i) => (
          <div
            key={member.id}
            title={member.character.name}
            className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[10px] font-medium text-sage relative"
            style={{
              marginLeft: i === 0 ? 0 : -8,
              zIndex: party.members.length - i,
            }}
          >
            {member.character.name.charAt(0).toUpperCase()}
          </div>
        ))}
        {party.members.length > 5 && (
          <div
            className="w-7 h-7 rounded-full bg-paper-3 border border-border flex items-center justify-center font-mono text-[9px] text-ink-3"
            style={{ marginLeft: -8 }}
          >
            +{party.members.length - 5}
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex gap-2 mt-4">
        <Link href={`/dashboard/party/${party.id}`} className="flex-1">
          <Button className="w-full font-sans text-[13px] font-medium bg-ink text-paper rounded-sm py-2.5 cursor-pointer hover:bg-ink/90 transition-colors">
            {t("buttons.viewParty")}
          </Button>
        </Link>
        {isOwner && (
          <button
            onClick={(e) => {
              e.preventDefault();
              setShowInvite(true);
            }}
            className="border border-border-strong rounded-sm px-3.5 flex items-center gap-1.5 font-sans text-[12px] text-ink-2 hover:bg-paper-3 transition-colors"
          >
            <svg
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            {t("buttons.invite")}
          </button>
        )}
      </div>
      {isOwner && showInvite && (
        <InviteDialog
          partyId={party.id}
          partyName={party.name}
          open={showInvite}
          onOpenChange={setShowInvite}
        />
      )}
    </div>
  );
}
