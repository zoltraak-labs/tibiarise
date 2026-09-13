"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Card,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PlayerBreakdownTable } from "@/components/loot-split/player-breakdown-table";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  applyPlayerMappings,
  getAvailableMappingDestinations,
  isMappingDestination,
} from "@/services/loot-split/aggregate-players";
import {
  calculateTransfers,
  type Transfer,
} from "@/services/loot-split/calculate-transfer";
import {
  parseSessionData,
  type SessionData,
} from "@/services/loot-split/parse-players-data";
import { formatNumberToLocaleString } from "@/utils/format-number";

export default function LootSplitView() {
  const t = useTranslations("LootSplitPage");
  const locale = useLocale();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [rawText, setRawText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [pasteError, setPasteError] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData>();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedPayer, setCopiedPayer] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Record<string, number>>({});
  const [aggregationEnabled, setAggregationEnabled] = useState(false);
  const [playerMappings, setPlayerMappings] = useState<Record<string, string>>(
    {},
  );
  const [removedPlayerNames, setRemovedPlayerNames] = useState<string[]>([]);

  const mappedPlayers = sessionData
    ? applyPlayerMappings(
        sessionData.players,
        aggregationEnabled ? playerMappings : undefined,
      )
    : [];
  const players = mappedPlayers.map((player) => ({
    ...player,
    enabled: !removedPlayerNames.includes(player.name),
  }));
  const enabledPlayers = players.filter((player) => player.enabled);
  const disabledPlayers = players.filter((player) => !player.enabled);
  const adjustedPlayers = players.map((player) => ({
    ...player,
    balance: player.balance - (player.enabled ? expenses[player.name] || 0 : 0),
  }));
  const transfers = sessionData
    ? enabledPlayers.length > 0
      ? calculateTransfers(adjustedPlayers)
      : { transfers: [], profitEach: 0 }
    : undefined;
  const appliedMappings = aggregationEnabled
    ? Object.entries(playerMappings)
    : [];
  const fairShare =
    transfers && enabledPlayers.length > 0
      ? Math.round(transfers.profitEach)
      : 0;

  function copyText(text: string, setter: (v: any) => void, key: any) {
    navigator.clipboard.writeText(text).catch(() => {});
    setter(key);
    setTimeout(() => setter(typeof key === "boolean" ? false : null), 1800);
  }

  function transferCmd(t: Transfer) {
    return `transfer ${t.amount} to ${t.to}`;
  }

  function applyText(text: string) {
    setRawText(text);
    setPasteError(false);
    const parsed = parseSessionData(text);
    if (typeof parsed === "string") {
      setPasteError(true);
      return;
    }
    setSessionData(parsed);
    setExpenses({});
    setPlayerMappings({});
    setRemovedPlayerNames([]);
  }

  async function handleClipboardPaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) applyText(text);
    } catch {
      textareaRef.current?.focus();
    }
  }

  function handleTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const text = e.target.value;
    setRawText(text);
    setPasteError(false);
    if (!text.trim()) {
      setSessionData(undefined);
      setExpenses({});
      setPlayerMappings({});
      setRemovedPlayerNames([]);
      return;
    }
    const parsed = parseSessionData(text);
    if (typeof parsed === "string") {
      setPasteError(true);
      return;
    }
    setSessionData(parsed);
    setExpenses({});
    setPlayerMappings({});
    setRemovedPlayerNames([]);
  }

  function _handleClear() {
    setRawText("");
    setSessionData(undefined);
    setPasteError(false);
    setExpenses({});
    setPlayerMappings({});
    setRemovedPlayerNames([]);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const text = e.dataTransfer.getData("text");
    if (text) applyText(text);
  }

  function handleTogglePlayer(name: string) {
    setRemovedPlayerNames((current) =>
      current.includes(name)
        ? current.filter((playerName) => playerName !== name)
        : [...current, name],
    );
  }

  function handleAddExtraExpense(name: string, value: number) {
    setExpenses((current) => ({ ...current, [name]: value }));
  }

  function handlePlayerMapping(source: string, destination: string) {
    setPlayerMappings((current) => {
      const updated = { ...current };
      if (destination === source) {
        delete updated[source];
      } else {
        updated[source] = destination;
      }
      return updated;
    });
  }

  function copyAllMessages() {
    if (!transfers) return;
    const text = transfers.transfers
      .map(
        (tr) =>
          `${t("form.result.needsToPay", {
            player: tr.from,
            amount: formatNumberToLocaleString(tr.amount, locale),
            to: tr.to,
          })} - ${transferCmd(tr)}`,
      )
      .join("\n");
    copyText(text, setCopiedFull, true);
    toast(t("form.result.copied"));
  }

  function _getInitials(name: string) {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh mx-auto">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-ink-3 flex items-center gap-1.5 mb-3">
        <Link href="/" className="text-sage hover:underline">
          Home
        </Link>
        <span>›</span>
        <Link href="/tools" className="text-sage hover:underline">
          Arsenal TibiaRise
        </Link>
        <span>›</span>
        <span>{t("title") || "Loot Split"}</span>
      </div>

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          {t("title") || "Loot Split"}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">
          {t("description") ||
            "It makes it easier to calculate the division of loot between team members."}
        </p>
      </div>

      {/* Two-column layout: stacks below lg so results stay reachable on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-[14px]">
        {/* ── Left: Input ── */}
        <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
          <div>
            <label
              htmlFor="hunt-session-textarea"
              className="block text-[15px] font-medium tracking-[-0.015em] text-ink mb-1"
            >
              {t("form.session.label") || "Paste your hunt session data"}
            </label>
            <div
              id="hunt-session-description"
              className="font-mono text-[11px] text-ink-3"
            >
              {t("form.session.description") ||
                "Paste your Tibia party hunt analyzer log directly below."}
            </div>
          </div>

          {/* Paste button */}
          <Button
            type="button"
            onClick={handleClipboardPaste}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-ink text-paper rounded-md text-[13px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
          >
            <svg
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <rect x="9" y="2" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            {t("form.result.pasteClipboard") || "Paste from Clipboard"}
          </Button>

          {/* Dropzone textarea */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "relative flex-1 min-h-[220px] rounded-md overflow-hidden transition-colors",
              isDragging
                ? "border-[1.5px] border-dashed border-sage bg-sage-light"
                : pasteError
                  ? "border-[1.5px] border-dashed border-terra bg-paper"
                  : "border-[1.5px] border-dashed border-border-strong bg-paper",
            )}
          >
            {!rawText && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none p-5 text-center">
                <svg
                  width="30"
                  height="30"
                  fill="none"
                  stroke="var(--color-ink-4)"
                  strokeWidth="1"
                  viewBox="0 0 24 24"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="12" y2="17" />
                </svg>
                <div>
                  <div className="font-mono text-[11px] font-medium text-ink mb-1">
                    {t("form.session.step1") ||
                      "1. Copy log from Tibia party analyzer"}
                  </div>
                  <div className="font-mono text-[11px] text-ink-3">
                    {t("form.session.step2") ||
                      "2. Paste log here or click Paste button"}
                  </div>
                </div>
              </div>
            )}
            <Textarea
              id="hunt-session-textarea"
              ref={textareaRef}
              value={rawText}
              onChange={handleTextChange}
              onPaste={(e) => applyText(e.clipboardData.getData("text"))}
              aria-describedby="hunt-session-description"
              aria-invalid={pasteError || undefined}
              className="absolute inset-0 w-full h-full border-none outline-none bg-transparent p-[14px] font-mono text-base sm:text-[11px] text-ink resize-none leading-[1.65] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sage-mid"
            />
          </div>

          {/* Error state */}
          {pasteError && (
            <div className="font-mono text-[11px] text-terra px-3 py-2 bg-terra-light border border-terra-light rounded-md">
              {t("form.session.error") ||
                "Could not parse this log. Make sure it's from the Tibia party hunt analyzer."}
            </div>
          )}

          <Accordion type="single" collapsible>
            <AccordionItem
              value="advanced-configuration"
              className="border-t border-b-0 border-border"
            >
              <AccordionTrigger className="py-3 text-[13px]">
                {t("form.advanced.title")}
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 rounded-md bg-paper-3 p-3.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <Label
                        htmlFor="character-aggregation"
                        className="text-[13px] font-medium text-ink"
                      >
                        {t("form.advanced.aggregationLabel")}
                      </Label>
                      <p
                        id="character-aggregation-description"
                        className="text-pretty font-mono text-[10px] leading-relaxed text-ink-3"
                      >
                        {t("form.advanced.description")}
                      </p>
                    </div>
                    <Switch
                      id="character-aggregation"
                      checked={aggregationEnabled}
                      onCheckedChange={setAggregationEnabled}
                      aria-describedby="character-aggregation-description"
                    />
                  </div>

                  {aggregationEnabled && sessionData && (
                    <ul className="space-y-2 border-t border-border pt-3">
                      {sessionData.players.map((player) => {
                        const isGroupDestination = isMappingDestination(
                          player.name,
                          playerMappings,
                        );
                        const mappingDescriptionId = `mapping-description-${player.name.replaceAll(" ", "-")}`;

                        return (
                          <li
                            key={player.name}
                            className="flex items-center justify-between gap-3"
                          >
                            <span
                              id={mappingDescriptionId}
                              className="min-w-0 truncate font-mono text-[11px] text-ink-2"
                            >
                              {player.name}
                            </span>
                            <Select
                              value={playerMappings[player.name] || player.name}
                              onValueChange={(destination) =>
                                handlePlayerMapping(player.name, destination)
                              }
                              disabled={isGroupDestination}
                            >
                              <SelectTrigger
                                aria-label={t("form.advanced.mappingLabel", {
                                  name: player.name,
                                })}
                                aria-describedby={mappingDescriptionId}
                                className="w-[180px] shrink-0 px-2 py-1 text-[11px]"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={player.name}>
                                  {t("form.advanced.ownCharacter")}
                                </SelectItem>
                                {getAvailableMappingDestinations(
                                  sessionData.players,
                                  playerMappings,
                                  player.name,
                                ).map((destination) => (
                                  <SelectItem
                                    key={destination.name}
                                    value={destination.name}
                                  >
                                    {destination.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {aggregationEnabled && !sessionData && (
                    <p className="text-pretty font-mono text-[10px] text-ink-3">
                      {t("form.advanced.awaitingSession")}
                    </p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>

        {/* ── Right: Results ── */}
        <Card
          radius="md"
          padding="none"
          className="flex flex-col overflow-hidden min-h-[420px]"
        >
          {!sessionData || !transfers ? (
            /* Empty state */
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-12 text-center">
              <div className="w-[52px] h-[52px] rounded-[var(--radius-md)] bg-paper-3 border border-border flex items-center justify-center">
                <svg
                  width="22"
                  height="22"
                  fill="none"
                  stroke="var(--color-ink-4)"
                  strokeWidth="1.2"
                  viewBox="0 0 24 24"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </div>
              <div>
                <div className="text-[16px] font-medium tracking-[-0.015em] text-ink mb-1.5">
                  {t("form.result.awaitingLogs") || "Awaiting Party Hunt Logs"}
                </div>
                <div className="font-mono text-[12px] text-ink-3 leading-relaxed max-w-[280px] mx-auto">
                  {t("form.result.description") ||
                    "Paste your hunt session data on the left and get an instant breakdown."}
                </div>
              </div>
            </div>
          ) : (
            /* Results */
            <div className="flex-1 overflow-y-auto p-[22px] flex flex-col gap-[22px]">
              {/* Session header + player toggles */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[15px] font-medium tracking-[-0.015em] text-ink mb-1">
                    Session Breakdown
                  </div>
                  <div className="font-mono text-[11px] text-ink-3">
                    {enabledPlayers.length} players active
                  </div>
                </div>
              </div>

              {appliedMappings.length > 0 && (
                <div
                  className="rounded-md border border-border bg-paper-3 px-3.5 py-3"
                  aria-live="polite"
                >
                  <div className="mb-2 font-mono text-[9px] uppercase text-ink-4">
                    {t("form.advanced.summary", {
                      count: appliedMappings.length,
                    })}
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {appliedMappings.map(([source, destination]) => (
                      <li
                        key={source}
                        className="rounded-full border border-sage-mid/40 bg-sage-light px-2.5 py-1 font-mono text-[10px] text-sage"
                      >
                        {source} → {destination}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Session totals */}
              <div className="grid grid-cols-3 gap-[10px]">
                {[
                  {
                    label: "Total Loot",
                    value: sessionData.players.reduce(
                      (s, p) => s + (p.loot ?? 0),
                      0,
                    ),
                    colorClass: "text-ink",
                  },
                  {
                    label: "Total Supplies",
                    value: sessionData.players.reduce(
                      (s, p) => s + (p.supplies ?? 0),
                      0,
                    ),
                    colorClass: "text-ink-2",
                  },
                  {
                    label: "Total Balance",
                    value: transfers.profitEach * enabledPlayers.length,
                    colorClass: "text-sage",
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="bg-paper-3 border border-border rounded-md p-3.5"
                  >
                    <div className="font-mono text-[9px] text-ink-4 mb-1.5 uppercase tracking-[0.1em]">
                      {s.label}
                    </div>
                    <div
                      className={cn(
                        "font-mono text-[14px] font-medium",
                        s.colorClass,
                      )}
                    >
                      {formatNumberToLocaleString(s.value, locale)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Fair share callout */}
              <div className="flex items-center gap-2.5 bg-sage-light border border-sage-mid/40 rounded-md px-[14px] py-[10px]">
                <svg
                  width="14"
                  height="14"
                  fill="none"
                  stroke="var(--color-sage)"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 22C6.48 22 2 17.52 2 12S6.48 2 12 2s10 4.48 10 10-4.48 10-10 10z" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <div className="font-mono text-[11px] text-sage">
                  Fair share per player:{" "}
                  <strong>
                    {formatNumberToLocaleString(fairShare, locale)}
                  </strong>{" "}
                  gold each
                </div>
              </div>

              {/* Player breakdown table */}
              <div>
                <div className="font-mono text-[9px] text-ink-4 mb-2 uppercase tracking-[0.1em]">
                  Player breakdown
                </div>
                <PlayerBreakdownTable
                  activePlayers={adjustedPlayers.filter(
                    (player) => player.enabled,
                  )}
                  removedPlayers={disabledPlayers}
                  fairShare={fairShare}
                  expenses={expenses}
                  onToggleRemove={handleTogglePlayer}
                  onExpenseChange={handleAddExtraExpense}
                />
              </div>

              {/* Required transfers */}
              {transfers.transfers.length > 0 ? (
                <div>
                  <div className="font-mono text-[9px] text-ink-4 mb-2 uppercase tracking-[0.1em]">
                    {t("form.result.recommendedTransfers") ||
                      "Required transfers"}
                  </div>
                  <div className="flex flex-col gap-[7px]">
                    {transfers.transfers.map((transfer, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 bg-paper border border-border rounded-md px-4 py-[11px] flex-wrap"
                      >
                        <div className="w-[22px] h-[22px] rounded-full bg-terra-light border border-terra-light flex items-center justify-center flex-shrink-0">
                          <svg
                            width="9"
                            height="9"
                            fill="none"
                            stroke="var(--color-terra)"
                            strokeWidth="2"
                            viewBox="0 0 12 12"
                          >
                            <path d="M1 6h10M7 2l4 4-4 4" />
                          </svg>
                        </div>
                        <div className="text-[13px] font-medium text-terra">
                          {transfer.from}
                        </div>
                        <div className="font-mono text-[10px] text-ink-3 flex items-center gap-1">
                          {t("form.result.transfersText") || "pays"}
                          <span className="font-mono font-medium text-[11px] text-ink bg-paper-3 border border-border px-2 py-0.5 rounded-full ml-0.5">
                            {formatNumberToLocaleString(
                              transfer.amount,
                              locale,
                            )}
                          </span>
                          {t("form.result.toText") || "to"}
                        </div>
                        <div className="text-[13px] font-medium text-sage">
                          {transfer.to}
                        </div>
                        <div className="ml-auto flex items-center gap-[7px]">
                          <div className="font-mono text-[10px] text-ink-3 bg-paper-3 border border-border px-[10px] py-1 rounded-full hidden sm:block">
                            {transferCmd(transfer)}
                          </div>
                          <Button
                            type="button"
                            onClick={() =>
                              copyText(transferCmd(transfer), setCopiedIdx, i)
                            }
                            className={cn(
                              "font-mono text-[11px] font-medium px-3 py-[5px] rounded-full border-none cursor-pointer transition-colors",
                              copiedIdx === i
                                ? "bg-sage text-white"
                                : "bg-ink text-paper",
                            )}
                          >
                            {copiedIdx === i
                              ? t("form.result.copied") || "Copied!"
                              : t("form.result.copy") || "Copy"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Footer copy actions */}
                  <div className="flex items-center gap-4 mt-[14px] flex-wrap">
                    <Button
                      type="button"
                      onClick={copyAllMessages}
                      className={cn(
                        "px-[18px] py-[10px] rounded-md text-[12px] font-medium border-none cursor-pointer transition-colors",
                        copiedFull ? "bg-sage text-white" : "bg-ink text-paper",
                      )}
                    >
                      {copiedFull
                        ? t("form.result.copied") || "Copied!"
                        : t("form.result.copyFull") ||
                          "Copy Full Clipboard Message"}
                    </Button>
                    {[...new Set(transfers.transfers.map((tr) => tr.from))].map(
                      (payer) => (
                        <Button
                          key={payer}
                          type="button"
                          onClick={() => {
                            const text = transfers.transfers
                              .filter((tr) => tr.from === payer)
                              .map(transferCmd)
                              .join("\n");
                            copyText(text, setCopiedPayer, payer);
                          }}
                          className={cn(
                            "font-mono text-[11px] bg-transparent border-none px-1 py-2 -mx-1 -my-2 cursor-pointer transition-colors",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-light focus-visible:rounded-md",
                            copiedPayer === payer
                              ? "text-sage"
                              : "text-ink-3 hover:text-ink",
                          )}
                        >
                          {copiedPayer === payer
                            ? `Copied ${payer}!`
                            : t("form.result.copyPlayerTransfers", {
                                player: payer,
                              }) || `Copy ${payer} transfers`}
                        </Button>
                      ),
                    )}
                  </div>
                </div>
              ) : (
                <div className="font-mono text-[12px] text-ink-3 p-5 border border-dashed border-border rounded-md text-center">
                  {t("form.result.balanced") ||
                    "Split is perfectly balanced. No bank transfers needed!"}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
      <PartnershipCard placement="loot-split-results" className="mt-6" />
    </div>
  );
}
