"use client";

import { PlusIcon } from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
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
import { createParty } from "@/app/actions/party.actions";
import { Link } from "@/i18n/routing";
import { useInvalidatePartyData } from "@/queries/party.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";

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
        <Button className="rounded-lg px-6 py-5 transition-all">
          <PlusIcon size={18} className="mr-2" />
          {t("buttons.createParty")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="mb-4 mt-4">
          <DialogTitle className="text-2xl font-sans font-medium">
            {t("form.create.title")}
          </DialogTitle>
          <DialogDescription className="text-ink-3">
            {t("form.create.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="partyName">{t("form.create.nameLabel")}</Label>
            <Input
              id="partyName"
              placeholder={t("form.create.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="partyDescription">
              {t("form.create.descriptionLabel")}
            </Label>
            <Input
              id="partyDescription"
              placeholder={t("form.create.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{t("form.create.characterLabel")}</Label>
            {loadingCharacters ? (
              <p
                role="status"
                className="font-mono text-[11px] text-ink-3 py-2"
              >
                {t("form.create.loadingCharacters")}
              </p>
            ) : charactersError ? (
              <div
                role="alert"
                className="rounded-md border border-terra/30 bg-terra/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <p className="text-[12px] text-terra">
                  {t("form.create.loadCharactersFailed")}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => refetchCharacters()}
                >
                  {t("form.create.retry")}
                </Button>
              </div>
            ) : characters?.length === 0 ? (
              <div className="rounded-md border border-dashed border-border bg-paper-2 p-4 text-center space-y-3">
                <p className="font-mono text-[11px] text-ink-3">
                  {t("form.create.noCharacters")}
                </p>
                <Button asChild type="button" variant="outline" size="sm">
                  <Link href="/dashboard/characters">
                    {t("form.create.verifyCharacter")}
                  </Link>
                </Button>
              </div>
            ) : (
              <Select value={characterId} onValueChange={setCharacterId}>
                <SelectTrigger>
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
          <Button
            type="submit"
            disabled={loading || !name || !characterId}
            className="w-full rounded-lg py-5"
          >
            {loading ? t("form.create.loading") : t("buttons.createParty")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
