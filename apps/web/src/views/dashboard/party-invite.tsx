"use client";

import {
  SpinnerGapIcon as Loader2Icon,
  ShieldIcon,
  UsersIcon as Users2Icon,
} from "@phosphor-icons/react";
import {
  Chip,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { acceptInvite } from "@/app/actions/party.actions";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { Link, useRouter } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import { useGetUserCharacters } from "@/queries/user-data.query";

interface PartyInviteViewProps {
  inviteCode: string;
  party: {
    id: string;
    name: string;
    description: string | null;
    memberCount: number;
  };
  /** The viewer's character already in this party, if any. */
  joinedAs: string | null;
}

export const PartyInviteView = ({
  inviteCode,
  party,
  joinedAs,
}: PartyInviteViewProps) => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const session = useSession();
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const [loading, setLoading] = useState(false);
  const [characterId, setCharacterId] = useState("");

  const { data: characters, isLoading: isLoadingCharacters } =
    useGetUserCharacters(session.data?.user?.email || "");

  const handleJoin = async () => {
    if (!characterId) return;
    setLoading(true);
    try {
      const result = await acceptInvite(inviteCode, characterId);
      if (!result.ok) {
        toast.error(
          result.code === "ALREADY_MEMBER"
            ? t("invite.alreadyMember")
            : result.code === "PARTY_FULL"
              ? t("invite.partyFull")
              : result.code === "INVALID_INVITE"
                ? t("invite.expired")
                : t("invite.error"),
        );
        return;
      }
      toast.success(t("invite.success"));
      router.push(`/dashboard/party/${party.id}`);
    } catch {
      toast.error(t("invite.error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-[1200px] items-start justify-center px-4 pb-16 sm:px-8">
      <section
        aria-labelledby="party-invite-title"
        className="w-full max-w-[480px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none sm:p-8"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="inline-flex size-16 items-center justify-center rounded-full bg-brand-tint">
            <ShieldIcon className="size-8 text-brand-text" aria-hidden="true" />
          </span>
          <h1
            id="party-invite-title"
            className="font-display text-[clamp(28px,5vw,34px)] font-semibold leading-[1.15] tracking-[-0.015em] text-ink"
            style={DISPLAY_FONT}
          >
            {joinedAs
              ? party.name
              : t("invite.joinTitle", { partyName: party.name })}
          </h1>
          {party.description && (
            <p className="text-[15px] text-ink-2">{party.description}</p>
          )}
          <Chip tone="muted" icon={<Users2Icon size={14} aria-hidden="true" />}>
            {t("memberCount", { count: party.memberCount })}
          </Chip>
        </div>

        {joinedAs ? (
          <div className="mt-6 flex flex-col gap-4 text-center">
            <p className="text-[15px] text-ink-2">
              {t("invite.alreadyIn", { character: joinedAs })}
            </p>
            <Link
              href={`/dashboard/party/${party.id}`}
              className="inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-5 text-[15px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {t("invite.open")}
            </Link>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label
                id="party-invite-character"
                className="text-[13px] font-normal text-ink-2"
              >
                {t("invite.selectCharacter")}
              </Label>
              {!isLoadingCharacters && characters?.length === 0 ? (
                <div className="flex flex-col items-start gap-3 rounded-[20px] bg-paper-3 p-4">
                  <p className="text-[14px] text-ink-2">
                    {t("invite.noCharacters")}
                  </p>
                  <Link
                    href="/dashboard?verify=1"
                    className="inline-flex h-11 items-center rounded-full bg-paper-2 px-4 text-[14px] text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {t("form.create.verifyCharacter")}
                  </Link>
                </div>
              ) : (
                <Select value={characterId} onValueChange={setCharacterId}>
                  <SelectTrigger aria-labelledby="party-invite-character">
                    <SelectValue
                      placeholder={t("invite.selectCharacterPlaceholder")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoadingCharacters ? (
                      <div className="flex items-center justify-center p-4">
                        <Loader2Icon
                          className="size-4 animate-spin text-ink-2"
                          aria-hidden="true"
                        />
                      </div>
                    ) : (
                      characters?.map((char) => (
                        <SelectItem key={char.id} value={char.id}>
                          {char.name} ({formatNumber(char.level, locale)}{" "}
                          {char.vocation})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-brand px-5 text-[15px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
              onClick={handleJoin}
              disabled={loading || !characterId}
            >
              {loading ? (
                <Loader2Icon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                t("invite.joinButton")
              )}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
