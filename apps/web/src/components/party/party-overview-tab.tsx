"use client";

import { CrownIcon as Crown } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Party } from "@/queries/party.queries";
import { InviteDialog } from "./invite-dialog";

interface PartyOverviewTabProps {
  party: Party;
  isOwner: boolean;
  sessionCount?: number;
}

export function PartyOverviewTab({
  party,
  isOwner,
  sessionCount,
}: PartyOverviewTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");

  const world = party.members[0]?.character.world ?? "—";

  const stats = [
    { label: t("overview.members"), value: String(party.members.length) },
    {
      label: "Sessions",
      value: sessionCount != null ? String(sessionCount) : "—",
    },
    { label: "World", value: world },
    {
      label: t("overview.createdAt"),
      value: new Date(party.createdAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-paper-2 border border-border rounded-md p-4"
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.09em] text-ink-3 mb-2">
              {s.label}
            </div>
            <div className="text-[22px] font-medium tracking-[-0.025em] text-ink">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Members list */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="text-[14px] font-medium text-ink">
            {t("overview.memberList")}
          </div>
          {isOwner && (
            <InviteDialog partyId={party.id} partyName={party.name} />
          )}
        </div>
        <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
          {party.members.map((member, _i) => (
            <div
              key={member.id}
              className="flex items-center gap-3.5 px-5 py-3.5 border-b border-border last:border-0"
            >
              <div className="w-8 h-8 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[11px] font-medium text-sage flex-shrink-0">
                {member.character.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-ink">
                    {member.character.name}
                  </span>
                  {member.isLeader && (
                    <Crown size={13} className="text-sage flex-shrink-0" />
                  )}
                </div>
                <div className="font-mono text-[11px] text-ink-3 mt-0.5">
                  {member.character.vocation ?? "Unknown"} · Level{" "}
                  {member.character.level} · {member.character.world}
                </div>
              </div>
              <span className="font-mono text-[10px] text-ink-4">
                {new Date(member.joinedAt).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
