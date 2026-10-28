"use client";

import { Coins, Plus } from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import type React from "react";
import { useEffect, useState } from "react";
import { AddProfitEntry } from "@/components/profit-manager/add-profit-entry";
import { ProfitManagerCards } from "@/components/profit-manager/profit-manager-cards";
import { ProfitTable } from "@/components/profit-manager/profit-table/profit-table";
import { Link } from "@/i18n/routing";
import { useProfitHistory } from "@/queries/profit-manager.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";

export const ProfitManagerView: React.FC = () => {
  const session = useSession();
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const tGeneral = useTranslations("General");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data: characters, isLoading: isLoadingCharacters } =
    useGetUserCharacters(session.data?.user?.email || "");
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (characters && characters.length > 0 && !selectedCharacter) {
      setSelectedCharacter(characters[0].id);
    }
  }, [characters, selectedCharacter]);

  const { data: history, isLoading: isLoadingHistory } = useProfitHistory(
    selectedCharacter || "",
  );
  const isPageLoading =
    isLoadingCharacters || (selectedCharacter && isLoadingHistory);

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
        <Link href="/" className="hover:text-ink hover:underline">
          {tGeneral("home")}
        </Link>
        <span>›</span>
        <span>{t("title")}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-6 border-b border-border">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
            {t("title")}
          </h1>
          <p className="font-mono text-[12px] text-ink-3">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Character selector */}
          <div className="flex items-center gap-2">
            <Label
              htmlFor="characterSelect"
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3 whitespace-nowrap"
            >
              {t("form.characterSelect.label")}
            </Label>
            <Select
              onValueChange={setSelectedCharacter}
              value={selectedCharacter || ""}
              defaultValue={characters?.[0]?.id || ""}
            >
              <SelectTrigger
                id="characterSelect"
                className="h-9 text-[13px] bg-paper-2 border border-border-strong rounded-sm w-44 focus:ring-sage/20 text-ink"
              >
                <SelectValue
                  placeholder={t("form.characterSelect.placeholder")}
                />
              </SelectTrigger>
              <SelectContent className="bg-paper-2 border border-border text-ink">
                {characters?.map((char) => (
                  <SelectItem
                    key={char.id}
                    value={char.id}
                    className="focus:bg-paper-3 focus:text-ink"
                  >
                    {char.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* New entry dialog */}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="h-11 gap-2 rounded-full bg-brand px-5 text-[13px] font-medium text-[#0d0e10] hover:brightness-110">
                <Plus size={14} weight="bold" />
                {t("buttons.newProfit")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader className="mb-4 mt-4">
                <DialogTitle className="text-[20px] font-medium tracking-[-0.02em] text-ink">
                  {t("form.add.title")}
                </DialogTitle>
                <DialogDescription className="text-[13px] text-ink-3">
                  {t("form.add.description")}
                </DialogDescription>
              </DialogHeader>
              <AddProfitEntry
                character={String(selectedCharacter)}
                setIsDialogOpen={setIsDialogOpen}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Body */}
      {isPageLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[14px]">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-[100px] rounded-[var(--radius-md)]"
              />
            ))}
          </div>
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-11 w-full rounded-[var(--radius-sm)]"
              />
            ))}
          </div>
        </div>
      ) : !history || history?.length === 0 ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="flex flex-col gap-5 rounded-[28px] bg-paper-2 p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-brand-text">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">
                {t("empty.title")}
              </h2>
              <p className="mt-1 text-[14px] text-ink-2">
                {t("noEntriesTitle")}
              </p>
            </div>
            <ol className="flex flex-col gap-2 text-[14px] text-ink-2">
              <li>1. {t("empty.step1")}</li>
              <li>2. {t("empty.step2")}</li>
              <li>3. {t("empty.step3")}</li>
            </ol>
            <p className="rounded-[20px] bg-gold-tint px-4 py-3 text-[13px] text-gold-text">
              {t("empty.hook")}
            </p>
          </div>
          <div className="rounded-[28px] bg-paper-2 p-7">
            <AddProfitEntry
              character={String(selectedCharacter)}
              setIsDialogOpen={setIsDialogOpen}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <ProfitManagerCards />

          <div className="space-y-3">
            <div className="flex justify-end">
              <span className="font-mono text-[10px] text-ink-3 bg-paper-3 px-3 py-1.5 rounded-full border border-border">
                {t.rich("tibiaTradeNote", {
                  tibiaTrade: (chunks) => (
                    <Link
                      href="https://tibiatrade.gg/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sage hover:underline ml-1"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </span>
            </div>
            <ProfitTable character={String(selectedCharacter)} />
          </div>
        </div>
      )}
    </div>
  );
};
