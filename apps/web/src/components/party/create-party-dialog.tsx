"use client";

import { PlusIcon } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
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
import { createParty } from "@/app/actions/party.actions";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { useInvalidatePartyData } from "@/queries/party.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";

const FIELD_LABEL = "text-[13px] text-ink-2";
const SECONDARY_ON_SOFT =
  "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-2 px-4 text-[14px] text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function CreatePartyDialog() {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [loading, setLoading] = useState(false);
  const { invalidateParties } = useInvalidatePartyData();

  const {
    data: characters,
    isLoading: loadingCharacters,
    isError: charactersError,
    refetch: refetchCharacters,
  } = useGetUserCharacters(session.data?.user?.email || "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !characterId) return;

    setLoading(true);
    try {
      const result = await createParty({ name, description, characterId });
      if (!result.ok) {
        toast.error(t("createError"));
        return;
      }
      toast.success(t("createSuccess"));
      track("party_created");
      invalidateParties();
      setOpen(false);
      setName("");
      setDescription("");
      setCharacterId("");
    } catch {
      toast.error(t("createError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <PlusIcon size={14} aria-hidden="true" />
          {t("buttons.createParty")}
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader className="pr-10">
          <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
            {t("form.create.title")}
          </DialogTitle>
          <DialogDescription className="text-[14px] text-ink-2">
            {t("form.create.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="partyName" className="flex flex-col gap-1.5">
            <span className={FIELD_LABEL}>{t("form.create.nameLabel")}</span>
            <Input
              id="partyName"
              placeholder={t("form.create.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label htmlFor="partyDescription" className="flex flex-col gap-1.5">
            <span className={FIELD_LABEL}>
              {t("form.create.descriptionLabel")}
            </span>
            <Input
              id="partyDescription"
              placeholder={t("form.create.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span id="partyCharacterLabel" className={FIELD_LABEL}>
              {t("form.create.characterLabel")}
            </span>
            {loadingCharacters ? (
              <p
                role="status"
                className="flex h-11 items-center rounded-full bg-paper-3 px-4 text-[14px] text-ink-2"
              >
                {t("form.create.loadingCharacters")}
              </p>
            ) : charactersError ? (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-[20px] bg-paper-3 p-4 sm:flex-row sm:items-center"
              >
                <p className="text-[14px] text-danger">
                  {t("form.create.loadCharactersFailed")}
                </p>
                <button
                  type="button"
                  className={SECONDARY_ON_SOFT}
                  onClick={() => refetchCharacters()}
                >
                  {t("form.create.retry")}
                </button>
              </div>
            ) : characters?.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-[20px] bg-paper-3 p-4">
                <p className="text-[14px] text-ink-2">
                  {t("form.create.noCharacters")}
                </p>
                <Link
                  href="/dashboard/characters"
                  className={SECONDARY_ON_SOFT}
                >
                  {t("form.create.verifyCharacter")}
                </Link>
              </div>
            ) : (
              <Select value={characterId} onValueChange={setCharacterId}>
                <SelectTrigger aria-labelledby="partyCharacterLabel">
                  <SelectValue
                    placeholder={t("form.create.characterPlaceholder")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {characters?.map((char) => (
                    <SelectItem key={char.id} value={char.id}>
                      {char.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !name || !characterId}
            className="mt-2 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-brand px-5 text-[15px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? t("form.create.loading") : t("buttons.createParty")}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
