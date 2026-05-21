"use client";

import { Button } from "@/components/ui/button"; // Assuming default import path
import { Label } from "@/components/ui/label"; // Assuming default import path
import React, { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
// Assuming default import path
import { AddProfitEntry } from "@/components/profit-manager/add-profit-entry";
import { ProfitManagerCards } from "@/components/profit-manager/profit-manager-cards";
import { ProfitTable } from "@/components/profit-manager/profit-table/profit-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"; // New import for Select
import { Link } from "@/i18n/routing";
import { useProfitHistory } from "@/queries/profit-manager.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";

export const ProfitManagerView: React.FC = () => {
  const session = useSession();
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data: characters, isLoading: isLoadingCharacters } = useGetUserCharacters(
    session.data?.user?.email || "",
  );
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);

  useEffect(() => {
    if (characters && characters.length > 0 && !selectedCharacter) {
      setSelectedCharacter(characters[0].id);
    }
  }, [characters, selectedCharacter]);

  const handleCharacterSelect = (value: string) => {
    setSelectedCharacter(value);
  };

  const { data: history, isLoading: isLoadingHistory } = useProfitHistory(selectedCharacter || "");

  const isPageLoading = isLoadingCharacters || (selectedCharacter && isLoadingHistory);

  return (
    <div className="container mx-auto py-12 px-4 min-h-screen">
      <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-12">
        <div className="space-y-1 text-center md:text-left">
          <h2 className="text-4xl md:text-5xl font-heading font-bold text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
            {t("title")}
          </h2>
          <p className="text-muted-foreground">
            {t("subtitle", {
              defaultMessage: "Track your hunts and analyze your profit",
            })}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 bg-card/40 p-2 pr-4 rounded-[1.5rem] border border-border/50 backdrop-blur-sm">
          <div className="flex items-center gap-3 px-4 py-2">
            <Label
              htmlFor="characterSelect"
              className="text-sm font-medium text-muted-foreground whitespace-nowrap"
            >
              {t("form.characterSelect.label")}:
            </Label>
            <Select
              onValueChange={handleCharacterSelect}
              value={selectedCharacter || ""}
              defaultValue={characters?.[0]?.id || ""}
            >
              <SelectTrigger
                id="characterSelect"
                className="w-[180px] h-9 bg-background/50 border-border/50 rounded-lg focus:ring-primary/20"
              >
                <SelectValue
                  placeholder={t("form.characterSelect.placeholder")}
                />
              </SelectTrigger>
              <SelectContent>
                {characters?.map((char) => (
                  <SelectItem
                    key={char.id}
                    value={char.id}
                    className="cursor-pointer"
                  >
                    {char.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl px-6 py-5 shadow-soft-primary hover:glow-primary transition-all duration-300">
                {t("buttons.newProfit")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card text-card-foreground p-6 sm:rounded-[2rem] shadow-soft border-border/50 backdrop-blur-xl">
              <DialogHeader className="mb-4 mt-4">
                <DialogTitle className="text-2xl font-heading font-bold">
                  {t("form.add.title")}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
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

      {isPageLoading ? (
        <div className="space-y-8 animate-in fade-in duration-500">
          {/* Shimmering metric cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={idx}
                className="relative overflow-hidden rounded-[2rem] border border-border/50 bg-card shadow-soft p-6 space-y-4 border-l-4 border-l-primary/30"
              >
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-4 w-28 rounded" />
                </div>
                <Skeleton className="h-8 w-32 rounded" />
                <Skeleton className="h-3 w-40 rounded" />
              </div>
            ))}
          </div>

          {/* Shimmering filter box */}
          <div className="bg-card/40 border border-border/50 backdrop-blur-sm p-4 md:p-6 rounded-2xl flex flex-col gap-6">
            <div className="flex flex-col md:flex-row justify-between gap-4 items-end">
              <div className="flex flex-col gap-4 w-full md:w-auto">
                <Skeleton className="h-3 w-20 rounded" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-24 rounded-xl" />
                  <Skeleton className="h-8 w-24 rounded-xl" />
                  <Skeleton className="h-8 w-24 rounded-xl" />
                </div>
              </div>
              <div className="flex flex-col md:flex-row items-end gap-3 w-full md:w-auto">
                <div className="w-full md:w-auto space-y-1.5">
                  <Skeleton className="h-3 w-24 rounded" />
                  <Skeleton className="h-9 w-40 rounded-xl" />
                </div>
                <div className="w-full md:w-auto space-y-1.5">
                  <Skeleton className="h-3 w-24 rounded" />
                  <Skeleton className="h-9 w-40 rounded-xl" />
                </div>
                <Skeleton className="h-9 w-20 rounded-xl" />
              </div>
            </div>
          </div>

          {/* Shimmering data table */}
          <div className="rounded-[2rem] border border-border/50 bg-card/60 backdrop-blur-md shadow-soft overflow-hidden p-1">
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
                  <Skeleton className="h-4 w-1/4 rounded" />
                  <Skeleton className="h-4 w-1/12 rounded" />
                  <Skeleton className="h-4 w-1/12 rounded" />
                  <Skeleton className="h-4 w-1/12 rounded" />
                  <Skeleton className="h-4 w-1/12 rounded" />
                  <Skeleton className="h-4 w-1/12 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : !history || history?.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 md:p-24 border border-dashed border-border/50 rounded-[2rem] bg-card/30 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-500">
          <div className="h-24 w-24 rounded-full bg-primary/5 flex items-center justify-center mb-6">
            <Coins className="h-10 w-10 text-primary/40" />
          </div>
          <h3 className="text-xl font-bold mb-2">{t("noEntriesTitle")}</h3>
          <p className="text-muted-foreground text-center max-w-md mb-8">
            {t("noProfitEntries")}
          </p>
          <Button
            onClick={() => setIsDialogOpen(true)}
            variant="outline"
            className="rounded-xl px-8 py-6 border-primary/20 hover:bg-primary/5 hover:text-primary transition-colors"
          >
            {t("buttons.addFirstHunt")}
          </Button>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
          <ProfitManagerCards />

          <div className="space-y-4">
            <div className="flex justify-end px-2">
              <div className="text-xs text-muted-foreground bg-muted/30 px-3 py-1.5 rounded-full border border-border/50">
                {t.rich("tibiaTradeNote", {
                  tibiaTrade: (chunks) => (
                    <Link
                      href="https://tibiatrade.gg/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 hover:underline transition-colors font-medium ml-1"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </div>
            </div>
            <ProfitTable character={String(selectedCharacter)} />
          </div>
        </div>
      )}
    </div>
  );
};
