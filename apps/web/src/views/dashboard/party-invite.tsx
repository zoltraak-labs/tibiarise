"use client";

import {
  SpinnerGapIcon as Loader2Icon,
  ShieldIcon,
  UsersIcon as Users2Icon,
} from "@phosphor-icons/react";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { acceptInvite } from "@/app/actions/party.actions";
import { useRouter } from "@/i18n/routing";
import { useGetUserCharacters } from "@/queries/user-data.query";

interface PartyInviteViewProps {
  inviteCode: string;
  party: {
    id: string;
    name: string;
    description: string | null;
    members: { id: string }[];
  };
}

export const PartyInviteView = ({
  inviteCode,
  party,
}: PartyInviteViewProps) => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const session = useSession();
  const router = useRouter();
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
    <div className="container mx-auto py-12 px-4 min-h-dvh flex items-center justify-center">
      <div className="w-full max-w-md bg-paper-2 border border-border rounded-md p-8 animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none">
        <div className="text-center mb-8">
          <div className="h-20 w-20 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center mx-auto mb-6">
            <ShieldIcon className="h-10 w-10 text-sage" />
          </div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink mb-2">
            {t("invite.joinTitle", { partyName: party.name })}
          </h1>
          {party.description && (
            <p className="text-ink-3 mb-4">{party.description}</p>
          )}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-paper-3 border border-border text-xs font-medium text-ink-3">
            <Users2Icon size={12} />
            {t("memberCount", { count: party.members.length })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium leading-none text-ink-2 ml-1">
              {t("invite.selectCharacter")}
            </Label>
            <Select value={characterId} onValueChange={setCharacterId}>
              <SelectTrigger className="w-full h-12 rounded-sm bg-paper-3 border border-border text-ink">
                <SelectValue
                  placeholder={t("invite.selectCharacterPlaceholder")}
                />
              </SelectTrigger>
              <SelectContent className="bg-paper-2 border border-border text-ink">
                {isLoadingCharacters ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2Icon className="h-4 w-4 animate-spin text-ink-3" />
                  </div>
                ) : characters?.length === 0 ? (
                  <div className="p-2 text-sm text-ink-3 text-center">
                    {t("invite.noCharacters")}
                  </div>
                ) : (
                  characters?.map((char) => (
                    <SelectItem
                      key={char.id}
                      value={char.id}
                      className="focus:bg-paper-3 focus:text-ink"
                    >
                      {char.name} ({char.level} {char.vocation})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <Button
            className="w-full h-12 rounded-sm bg-ink text-paper hover:bg-ink/90 text-base font-medium"
            onClick={handleJoin}
            disabled={loading || !characterId}
          >
            {loading ? (
              <Loader2Icon className="mr-2 h-4 w-4 animate-spin text-paper" />
            ) : (
              t("invite.joinButton")
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
