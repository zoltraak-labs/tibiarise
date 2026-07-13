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
        <Link href="/" className="text-sage hover:underline">
          Home
        </Link>
        <span>›</span>
        <span>{t("title")}</span>
      </div>

      {/* Header */}
      <div className="flex items-end justify-between gap-4 pb-6 mb-6 border-b border-border">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink mb-1">
            {t("title")}
          </h1>
          <p className="font-mono text-[12px] text-ink-3">{t("subtitle")}</p>
        </div>

        <div className="flex items-center gap-3">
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
              <Button className="h-9 px-4 rounded-sm bg-ink text-paper hover:bg-ink/90 text-[13px] font-medium gap-2">
                <Plus size={14} weight="bold" />
                {t("buttons.newProfit")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-paper-2 text-ink p-6 rounded-md border border-border">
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
        <div className="flex flex-col items-center justify-center py-16 gap-3 border border-dashed border-border rounded-md bg-paper-2">
          <div className="w-12 h-12 rounded-full bg-paper-3 border border-border flex items-center justify-center">
            <Coins className="h-5 w-5 text-ink-3" />
          </div>
          <p className="text-[14px] font-medium text-ink">
            {t("noEntriesTitle")}
          </p>
          <p className="text-[13px] text-ink-3 text-center max-w-sm">
            {t("noProfitEntries")}
          </p>
          <Button
            onClick={() => setIsDialogOpen(true)}
            className="mt-2 h-9 px-5 rounded-sm bg-ink text-paper hover:bg-ink/90 text-[13px]"
          >
            {t("buttons.addFirstHunt")}
          </Button>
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
