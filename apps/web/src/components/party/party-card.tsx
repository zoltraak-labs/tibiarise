"use client";

import { DotsThreeIcon } from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Skeleton,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteParty } from "@/app/actions/party.actions";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { InviteDialog } from "@/components/party/invite-dialog";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatGoldKk, formatNumber } from "@/lib/format";
import { isPartyOwner } from "@/lib/party-ownership";
import { cn } from "@/lib/utils";
import { type Party, useInvalidatePartyData } from "@/queries/party.queries";
import { formatShortDate } from "./party-format";

const MAX_AVATARS = 5;

const BRAND_GLOW =
  "radial-gradient(90% 80% at 100% 0%, color-mix(in srgb, var(--brand) 18%, transparent), transparent 55%)";

export function PartyCardSkeleton() {
  return (
    <div className="flex flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]">
      <Skeleton className="h-7 w-2/3 rounded-full" />
      <div className="flex">
        {Array.from({ length: 3 }).map((_, idx) => (
          <Skeleton key={idx} className="-mr-2.5 size-10 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-[68px] rounded-[18px]" />
        <Skeleton className="h-[68px] rounded-[18px]" />
      </div>
      <Skeleton className="h-11 rounded-full" />
    </div>
  );
}

interface PartyCardProps {
  party: Party;
}

export function PartyCard({ party }: PartyCardProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const p = useTranslations("Dashboard.PartyTrackerPage.panel");
  const locale = useLocale() as AppLocale;
  const [showInvite, setShowInvite] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const { invalidateParties } = useInvalidatePartyData();

  const remove = () =>
    startDelete(async () => {
      const result = await deleteParty(party.id).catch(() => ({ ok: false }));
      if (!result.ok) {
        toast.error(p("delete.failed"));
        return;
      }
      toast.success(p("delete.done"));
      setShowDelete(false);
      await invalidateParties();
    });

  // Only the leader can generate invite links, so members who merely joined the
  // party never see a button that the server action would reject.
  const isOwner = isPartyOwner(party);
  const world = party.members[0]?.character.world;
  const net = party.netBalance !== undefined ? Number(party.netBalance) : null;
  const positive = net !== null && net > 0;
  const extra = party.members.length - MAX_AVATARS;

  return (
    <article
      data-reveal=""
      aria-labelledby={`party-${party.id}`}
      className="flex min-w-0 flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
      style={positive ? { backgroundImage: BRAND_GLOW } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={`party-${party.id}`}
            className="font-display text-[24px] font-semibold leading-tight tracking-[-0.015em] text-ink"
            style={DISPLAY_FONT}
          >
            {party.name}
          </h2>
          <p className="text-[13px] text-ink-3">
            {world
              ? p("listMeta", {
                  world,
                  date: formatShortDate(party.createdAt, locale),
                })
              : t("memberCount", { count: party.members.length })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[12px]",
              party.isPublic
                ? "bg-brand-tint text-brand-text"
                : "bg-paper-3 text-ink-3",
            )}
          >
            {party.isPublic ? t("publicBadge") : p("private")}
          </span>
          {isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={p("delete.menu", { name: party.name })}
                className="-my-1.5 -mr-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-paper-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <DotsThreeIcon size={20} weight="bold" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setShowDelete(true)}
                >
                  {p("delete.button")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <ul
        aria-label={t("memberCount", { count: party.members.length })}
        className="flex"
      >
        {party.members.slice(0, MAX_AVATARS).map((member) => (
          <li
            key={member.id}
            title={member.character.name}
            className="-mr-2.5 rounded-full border-[3px] border-paper-2 bg-paper-2"
          >
            <VocationAvatar
              vocation={member.character.vocation}
              name={member.character.name}
              photoUrl={member.character.photoUrl}
              size={40}
              label={member.character.name}
            />
          </li>
        ))}
        {extra > 0 && (
          <li className="-mr-2.5 flex size-[46px] items-center justify-center rounded-full border-[3px] border-paper-2 bg-paper-3 text-[13px] font-semibold text-ink-3">
            +{extra}
          </li>
        )}
      </ul>

      {net !== null && (
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
            <dt className="text-[12px] text-ink-3">{p("balance")}</dt>
            <dd
              className={cn(
                "text-[18px] font-semibold [font-variant-numeric:tabular-nums]",
                positive
                  ? "text-brand-text"
                  : net < 0
                    ? "text-danger"
                    : "text-ink",
              )}
            >
              {positive ? "+" : ""}
              {formatGoldKk(net, locale)}
            </dd>
          </div>
          <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
            <dt className="text-[12px] text-ink-3">{p("stats.sessions")}</dt>
            <dd className="text-[18px] font-semibold text-ink">
              {formatNumber(party.sessionCount ?? 0, locale)}
            </dd>
          </div>
        </dl>
      )}

      <div className="mt-auto flex gap-2">
        <Link
          href={`/dashboard/party/${party.id}`}
          className="flex h-11 flex-1 items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-paper transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {p("openPanel")}
        </Link>
        {isOwner && (
          <button
            type="button"
            onClick={() => setShowInvite(true)}
            className="h-11 cursor-pointer rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {p("invite")}
          </button>
        )}
      </div>
      {isOwner && (
        <ConfirmDeleteDialog
          open={showDelete}
          onOpenChange={setShowDelete}
          title={p("delete.confirmTitle", { name: party.name })}
          body={p("delete.confirmBody")}
          confirmLabel={p("delete.confirm")}
          cancelLabel={p("delete.cancel")}
          pending={deleting}
          onConfirm={remove}
        />
      )}
      {isOwner && showInvite && (
        <InviteDialog
          partyId={party.id}
          partyName={party.name}
          open={showInvite}
          onOpenChange={setShowInvite}
        />
      )}
    </article>
  );
}
