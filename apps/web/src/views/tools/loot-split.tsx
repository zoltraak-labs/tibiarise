"use client";

import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  calculateTransfers,
  CalculatorTransfer,
  Transfer,
} from "@/services/loot-split/calculate-transfer";
import {
  parseSessionData,
  PlayerData,
  SessionData,
} from "@/services/loot-split/parse-players-data";
import { formatNumberToLocaleString } from "@/utils/format-number";
import { Label } from "@radix-ui/react-label";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";

export default function LootSplitView() {
  const form = useForm();
  const [sessionData, setSessionData] = useState<SessionData>();
  const [originalPlayersData, setOriginalPlayersData] =
    useState<PlayerData[]>();
  const [transfers, setTransfers] = useState<CalculatorTransfer>();
  const t = useTranslations("LootSplitPage");

  const copyTransferMessage = (transfer: Transfer) => {
    navigator.clipboard.writeText(
      `transfer ${transfer.amount} to ${transfer.to}`,
    );

    toast(t("form.result.copied"));
  };

  const copyAllMessages = (transfers: Transfer[]) => {
    const transfersString = transfers
      .map(
        (transfer) =>
          `${transfer.from} needs to pay ${formatNumberToLocaleString(
            transfer.amount,
          )} to ${transfer.to}. (transfer ${transfer.amount} to ${transfer.to})`,
      )
      .join("\n");

    navigator.clipboard.writeText(transfersString);
    toast(t("form.result.copied"));
  };

  const copyAllTransfersMessage = (
    transfers: Transfer[],
    player: PlayerData,
  ) => {
    const transfersString = transfers
      .filter((transfer) => transfer.from === player.name)
      .map((transfer) => `transfer ${transfer.amount} to ${transfer.to}`)
      .join(" / ");

    navigator.clipboard.writeText(transfersString);
    toast(t("form.result.copied"));
  };

  const calculateLootSplit = async (sessionData: SessionData) => {
    const transfers = await calculateTransfers(sessionData.players);
    setSessionData(sessionData);
    setTransfers(transfers);
  };

  const handleTogglePlayer = (player: PlayerData) => {
    calculateLootSplit({
      ...sessionData,
      players: sessionData?.players.map((p) =>
        p.name === player.name
          ? {
              ...p,
              enabled: !p.enabled,
            }
          : p,
      ),
    } as SessionData);
  };

  const handleAddExtraExpense = (player: PlayerData, value: number) => {
    const originalBalance = originalPlayersData?.find(
      (p) => p.name === player.name,
    )?.balance;

    calculateLootSplit({
      ...sessionData,
      players: sessionData?.players?.map((p) =>
        p.name === player.name && p.enabled
          ? {
              ...p,
              balance: isNaN(value)
                ? originalBalance
                : originalBalance! - value,
            }
          : p,
      ),
    } as SessionData);
  };

  const handlePasteSessionData = async (data: string) => {
    const sessionData = await parseSessionData(data);
    if (typeof sessionData === "string") {
      toast(t("form.session.error"));
      return;
    }

    setSessionData(sessionData);
    setOriginalPlayersData(sessionData.players);
    calculateLootSplit(sessionData);
  };

  const handleClipboardPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      form.setValue("session", text);
      handlePasteSessionData(text);
    } catch (err) {
      toast(t("form.result.clipboardBlocked") || "Clipboard access blocked. Please use Ctrl+V to paste directly.");
    }
  };

  const enabledPlayers = sessionData?.players.filter((p) => p.enabled);
  return (
    <div className="w-full space-y-8 select-none">
      {/* 🧭 Breadcrumb & Header */}
      <div className="flex flex-col gap-3">
        <SharedBreadcrumb
          items={[
            { label: "Tools", href: "/tools" },
            { label: t("title") || "Loot Splitter" },
          ]}
          className="mb-2"
        />
        <h1 className="text-4xl md:text-5xl font-heading font-black tracking-tight text-foreground bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
          {t("title") || "Loot Splitter"}
        </h1>
        <p className="text-sm md:text-base text-muted-foreground font-medium max-w-2xl leading-relaxed">
          {t("description") ||
            "Easily calculate party hunting shares, expenses, and bank transfers."}
        </p>
      </div>

      {/* 🎛️ Dual-Pane Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Pane: Session paste console */}
        <div className="lg:col-span-4 glass-premium p-6 rounded-[2rem] border border-white/5 space-y-6 flex flex-col">
          <div className="space-y-1">
            <h2 className="text-lg font-heading font-bold text-foreground">
              {t("form.session.label") || "Session Log"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("form.session.description") || "Paste your Tibia party hunt analyzer log directly below."}
            </p>
          </div>

          <Button
            type="button"
            onClick={handleClipboardPaste}
            className="w-full rounded-xl hover-lift bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold py-5 gap-2 shadow-soft-primary"
          >
            📋 {t("form.result.pasteClipboard") || "Paste from Clipboard"}
          </Button>

          <Form {...form}>
            <form className="space-y-4">
              <FormField
                control={form.control}
                name="session"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="relative group/console flex flex-col justify-center items-center w-full">
                        {/* Glowing active outline */}
                        <div className="absolute -inset-0.5 bg-gradient-to-r from-primary to-secondary rounded-2xl opacity-20 group-hover/console:opacity-40 blur transition duration-500" />
                        <Textarea
                          className="relative min-h-[260px] w-full rounded-2xl border-2 border-dashed border-primary/50 bg-card/60 focus:bg-card focus:border-primary text-xs font-mono p-4 resize-none transition-all duration-300 placeholder:text-transparent shadow-inner outline-none focus-visible:ring-2 focus-visible:ring-primary/40 text-foreground"
                          placeholder={
                            t("form.session.placeholder") ||
                            "Paste session log here..."
                          }
                          {...field}
                          onPaste={(e) =>
                            handlePasteSessionData(
                              e.clipboardData.getData("text"),
                            )
                          }
                        />
                        {!form.watch("session") && (
                          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4 space-y-4 text-center">
                            <Image
                              src="/assets/Treasure_Chest.gif"
                              alt="Treasure Chest"
                              width={64}
                              height={64}
                              className="opacity-80 animate-pulse"
                            />
                            <div className="space-y-1 px-4">
                              <p className="text-xs font-bold text-foreground/85">
                                {t("form.session.step1") || "1. Copy log from Tibia party analyzer"}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {t("form.session.step2") || "2. Paste log here or click Paste button"}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </div>

        {/* Right Pane: Results and Interactive Splitters */}
        <div className="lg:col-span-8 glass-premium p-6 md:p-8 rounded-[2rem] border border-white/5 space-y-8 min-h-[420px] flex flex-col justify-center">
          {!sessionData && (
            <div className="text-center py-16 space-y-4">
              <span className="text-5xl animate-bounce inline-block">📊</span>
              <h3 className="text-xl font-bold text-foreground">
                {t("form.result.awaitingLogs") || "Awaiting Party Hunt Logs"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                {t("form.result.description") ||
                  "Paste your Tibia session analyzer statistics on the left side to decompose party earnings."}
              </p>
            </div>
          )}

          {sessionData && transfers && (
            <div className="space-y-8">
              {/* Summary Stats Capsules */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-success/5 border border-success/15 hover:bg-success/10 transition-colors flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-success">
                      Total Profit
                    </span>
                    <h4 className="text-2xl md:text-3xl font-black font-heading text-foreground">
                      {formatNumberToLocaleString(
                        transfers.profitEach * enabledPlayers!.length,
                      )}{" "}
                      <span className="text-sm font-mono text-muted-foreground">
                        gp
                      </span>
                    </h4>
                  </div>
                  <Image
                    src="/assets/Gold_Coin.gif"
                    alt="Gold Coin"
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain"
                  />
                </div>

                <div className="p-5 rounded-2xl bg-primary/5 border border-primary/15 hover:bg-primary/10 transition-colors flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      Profit Share Each
                    </span>
                    <h4 className="text-2xl md:text-3xl font-black font-heading text-foreground">
                      {formatNumberToLocaleString(transfers.profitEach)}{" "}
                      <span className="text-sm font-mono text-muted-foreground">
                        gp
                      </span>
                    </h4>
                  </div>
                  <Image
                    unoptimized
                    src="/assets/Gold_Coin.gif"
                    alt="Gold Coin"
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain"
                  />
                </div>
              </div>

              {/* Toggle players chips section */}
              <div className="space-y-3 pt-4 border-t border-white/5">
                <div className="space-y-1">
                  <h3 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                    {t("form.result.removePlayers") || "Active Hunters"}
                    <span className="text-xs">🚫</span>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t("form.result.removePlayersDescription") ||
                      "Toggle a hunter off if they left early or won't participate in this split."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {sessionData.players.map((player) => (
                    <button
                      key={uuid()}
                      type="button"
                      onClick={() => handleTogglePlayer(player)}
                      className={cn(
                        "flex items-center gap-2.5 px-4 py-2 rounded-xl border text-xs font-bold transition-all duration-300 outline-none hover-lift",
                        player.enabled
                          ? "bg-primary/10 border-primary/20 text-primary shadow-soft-primary"
                          : "bg-white/5 border-white/5 text-muted-foreground opacity-40",
                      )}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current pulse-glow" />
                      {player.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Extra Expenses inputs deck */}
              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="space-y-1">
                  <h3 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                    {t("form.result.addExtraExpenses") ||
                      "Add Additional Expenses"}
                    <span className="text-xs">💸</span>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t("form.result.addExtraExpensesDescription") ||
                      "Enter any personal expenses (potions, runes, prey cards) to offset splits."}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {sessionData.players.map(
                    (player, index) =>
                      player.enabled && (
                        <div
                          key={`${player.name}-${player.damage}-${index}`}
                          className="flex flex-col gap-2 p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                        >
                          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                            {player.name}
                          </label>
                          <div className="relative">
                            <Input
                              type="number"
                              onChange={(e) =>
                                handleAddExtraExpense(
                                  player,
                                  parseInt(e.target.value),
                                )
                              }
                              placeholder="0"
                              className="h-10 px-4 pr-10 rounded-xl border border-white/10 bg-black/20 focus:border-primary/50 text-sm w-full"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-bold font-mono">
                              gp
                            </span>
                          </div>
                        </div>
                      ),
                  )}
                </div>
              </div>

              {/* 💸 Dynamic bank transfers ledger capsules */}
              <div className="space-y-4 pt-6 border-t border-white/5">
                <h3 className="text-lg font-heading font-bold text-foreground text-center">
                  {t("form.result.recommendedTransfers") || "Recommended Bank Transfers"}
                </h3>

                {transfers.transfers.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-white/5 border border-dashed border-white/10 text-center text-sm text-muted-foreground">
                    {t("form.result.balanced") || "Split is perfectly balanced. No bank transfers needed!"}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {transfers.transfers.map((transfer) => (
                      <div
                        key={uuid()}
                        className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all duration-300 gap-3"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span className="font-bold text-foreground">
                            {transfer.from}
                          </span>
                          <span>{t("form.result.transfersText") || "transfers"}</span>
                          <span className="font-mono text-success font-black bg-success/15 px-3 py-1 rounded-full text-xs">
                            {formatNumberToLocaleString(transfer.amount)} gp
                          </span>
                          <span>{t("form.result.toText") || "to"}</span>
                          <span className="font-bold text-foreground">
                            {transfer.to}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <code className="text-xs font-mono bg-black/40 px-3 py-2 rounded-xl border border-white/5 text-foreground select-all w-full text-center sm:text-left truncate">
                            transfer {transfer.amount} to {transfer.to}
                          </code>
                          <Button
                            size="sm"
                            className="bg-primary hover:bg-primary/90 h-9 px-3 rounded-xl text-xs hover-lift shadow-soft-primary shrink-0"
                            onClick={() => copyTransferMessage(transfer)}
                          >
                            {t("form.result.copy") || "Copy"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {transfers.transfers.length > 0 && (
                  <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                    <Button
                      onClick={() => copyAllMessages(transfers.transfers)}
                      className="w-full sm:w-auto rounded-xl hover-lift bg-primary text-primary-foreground hover:bg-primary/95 text-xs py-5 shadow-soft-primary"
                    >
                      {t("form.result.copyFull") || "Copy Full Clipboard Message"}
                    </Button>
                    {sessionData.players.map(
                      (player) =>
                        player.enabled &&
                        transfers.transfers.filter(
                          (p) => p.from === player.name,
                        ).length > 0 && (
                          <Button
                            key={uuid()}
                            onClick={() =>
                              copyAllTransfersMessage(
                                transfers.transfers,
                                player,
                              )
                            }
                            className="w-full sm:w-auto rounded-xl hover-lift bg-white/5 border border-white/10 hover:bg-white/10 text-xs py-5 text-foreground hover:text-foreground/80 font-semibold shadow-soft"
                          >
                            {t("form.result.copyPlayerTransfers", { player: player.name }) || `Copy ${player.name} transfers`}
                          </Button>
                        ),
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
