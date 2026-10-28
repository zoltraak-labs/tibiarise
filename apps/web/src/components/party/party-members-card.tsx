"use client";

import { CrownIcon as Crown } from "@phosphor-icons/react";
import { ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { Party } from "@/queries/party.queries";
import { InviteDialog } from "./invite-dialog";

interface PartyMembersCardProps {
  party: Party;
  isOwner: boolean;
}

/** Members of the party with the frame of their highest achievement tier. */
export function PartyMembersCard({ party, isOwner }: PartyMembersCardProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage.panel");

  return (
    <section
      data-reveal=""
      aria-labelledby="party-members"
      className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="party-members"
          className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
        >
          {t("members")}
        </h2>
        {isOwner && <InviteDialog partyId={party.id} partyName={party.name} />}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {party.members.map((member) => (
          <li key={member.id}>
            <Link
              href={`/character/${encodeURIComponent(member.character.name)}`}
              className="flex min-h-11 items-center gap-3 rounded-[18px] p-2 text-ink transition-colors hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <ProfileFrame tier={member.frameTier ?? "none"} size={44}>
                <VocationAvatar
                  vocation={member.character.vocation}
                  name={member.character.name}
                  photoUrl={member.character.photoUrl}
                  size="fill"
                />
              </ProfileFrame>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{member.character.name}</span>
                  {member.isLeader && (
                    <Crown
                      size={13}
                      aria-label={t("leader")}
                      className="shrink-0 text-brand-text"
                    />
                  )}
                </span>
                <span className="block truncate text-[12px] text-ink-3">
                  {t("memberMeta", {
                    vocation: member.character.vocation ?? t("unknownVocation"),
                    level: member.character.level,
                  })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
