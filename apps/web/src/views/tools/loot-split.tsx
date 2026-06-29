"use client";

import { Link } from "@/i18n/routing";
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
import { cn } from "@/lib/utils";
import { Button, Card, Input, Textarea } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

const SAMPLE_LOG = `Session data: From 2024-01-15, 10:00:00 to 2024-01-15, 12:30:00
Session: 2:30h
Loot Type: Market
Loot: 3,847,200
Supplies: 1,245,600
Balance: 2,601,600

Kharsek (Leader)
  Loot: 1,543,800
  Supplies: 498,240
  Balance: 1,045,560

Dejairzin
  Loot: 1,231,104
  Supplies: 373,680
  Balance: 857,424

Blasted Bojack
  Loot: 769,440
  Supplies: 249,120
  Balance: 520,320

Norcy
  Loot: 302,856
  Supplies: 124,560
  Balance: 178,296`;

export default function LootSplitView() {
  const t = useTranslations("LootSplitPage");
  const locale = useLocale();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [rawText, setRawText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [pasteError, setPasteError] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData>();
  const [originalPlayersData, setOriginalPlayersData] = useState<PlayerData[]>();
  const [transfers, setTransfers] = useState<CalculatorTransfer>();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedPayer, setCopiedPayer] = useState<string | null>(null);

  const enabledPlayers = sessionData?.players.filter((p) => p.enabled) ?? [];
  const fairShare =
    transfers && enabledPlayers.length > 0
      ? Math.round(transfers.profitEach)
      : 0;

  function copyText(text: string, setter: (v: any) => void, key: any) {
    navigator.clipboard.writeText(text).catch(() => {});
    setter(key);
    setTimeout(() => setter(null), 1800);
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
    setOriginalPlayersData(parsed.players);
    const result = calculateTransfers(parsed.players);
    setTransfers(result);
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
      setTransfers(undefined);
      return;
    }
    const parsed = parseSessionData(text);
    if (typeof parsed === "string") {
      setPasteError(true);
      return;
    }
    setSessionData(parsed);
    setOriginalPlayersData(parsed.players);
    const result = calculateTransfers(parsed.players);
    setTransfers(result);
  }

  function handleClear() {
    setRawText("");
    setSessionData(undefined);
    setTransfers(undefined);
    setPasteError(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const text = e.dataTransfer.getData("text");
    if (text) applyText(text);
  }

  function handleTogglePlayer(player: PlayerData) {
    if (!sessionData) return;
    const updated = {
      ...sessionData,
      players: sessionData.players.map((p) =>
        p.name === player.name ? { ...p, enabled: !p.enabled } : p,
      ),
    };
    setSessionData(updated);
    const result = calculateTransfers(updated.players);
    setTransfers(result);
  }

  function handleAddExtraExpense(player: PlayerData, value: number) {
    if (!sessionData || !originalPlayersData) return;
    const originalBalance = originalPlayersData.find(
      (p) => p.name === player.name,
    )?.balance;
    const updated = {
      ...sessionData,
      players: sessionData.players.map((p) =>
        p.name === player.name && p.enabled
          ? {
              ...p,
              balance: isNaN(value) ? (originalBalance ?? p.balance) : (originalBalance ?? p.balance) - value,
            }
          : p,
      ),
    };
    setSessionData(updated);
    const result = calculateTransfers(updated.players);
    setTransfers(result);
  }

  function copyAllMessages() {
    if (!transfers) return;
    const text = transfers.transfers
      .map(
        (tr) =>
          `${tr.from} needs to pay ${formatNumberToLocaleString(tr.amount, locale)} to ${tr.to}. (transfer ${tr.amount} to ${tr.to})`,
      )
      .join("\n");
    navigator.clipboard.writeText(text);
    toast(t("form.result.copied"));
  }

  function getInitials(name: string) {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh max-w-[1100px] mx-auto">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5 mb-3">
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
      <div className="pb-6 mb-6 border-b border-border/50">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
          {t("title") || "Loot Split"}
        </h1>
        <p className="font-mono text-[12px] text-muted-foreground">
          {t("description") ||
            "It makes it easier to calculate the division of loot between team members."}
        </p>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-[14px]">

        {/* ── Left: Input ── */}
        <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
          <div>
            <div className="text-[15px] font-medium tracking-[-0.015em] text-foreground mb-1">
              {t("form.session.label") || "Paste your hunt session data"}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">
              {t("form.session.description") ||
                "Paste your Tibia party hunt analyzer log directly below."}
            </div>
          </div>

          {/* Paste button */}
          <Button
            type="button"
            onClick={handleClipboardPaste}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-foreground text-background rounded-[var(--radius-sm)] text-[13px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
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
              "relative flex-1 min-h-[220px] rounded-[var(--radius-sm)] overflow-hidden transition-colors",
              isDragging
                ? "border-[1.5px] border-dashed border-sage bg-sage-light"
                : pasteError
                  ? "border-[1.5px] border-dashed border-destructive/60 bg-background"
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
                  <div className="font-mono text-[11px] font-medium text-foreground mb-1">
                    {t("form.session.step1") ||
                      "1. Copy log from Tibia party analyzer"}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {t("form.session.step2") ||
                      "2. Paste log here or click Paste button"}
                  </div>
                </div>
              </div>
            )}
            <Textarea
              ref={textareaRef}
              value={rawText}
              onChange={handleTextChange}
              onPaste={(e) => applyText(e.clipboardData.getData("text"))}
              className="absolute inset-0 w-full h-full border-none outline-none bg-transparent p-[14px] font-mono text-[11px] text-foreground resize-none leading-[1.65]"
            />
          </div>

          {/* Error state */}
          {pasteError && (
            <div className="font-mono text-[11px] text-destructive px-3 py-2 bg-destructive/5 border border-destructive/20 rounded-[var(--radius-sm)]">
              {t("form.session.error") ||
                "Could not parse this log. Make sure it's from the Tibia party hunt analyzer."}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex gap-2">
            {rawText ? (
              <Button
                type="button"
                onClick={handleClear}
                className="flex-1 py-[9px] font-mono text-[11px] tracking-[0.04em] text-muted-foreground border border-border rounded-[var(--radius-sm)] bg-transparent cursor-pointer hover:border-border-strong hover:text-foreground transition-colors"
              >
                {t("form.clear") || "Clear"}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => applyText(SAMPLE_LOG)}
                className="flex-1 py-[9px] font-mono text-[11px] tracking-[0.04em] text-sage border border-border rounded-[var(--radius-sm)] bg-transparent cursor-pointer hover:border-sage transition-colors"
              >
                {t("form.loadSample") || "Load sample data"}
              </Button>
            )}
          </div>
        </Card>

        {/* ── Right: Results ── */}
        <Card radius="md" padding="none" className="flex flex-col overflow-hidden min-h-[420px]">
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
                <div className="text-[16px] font-medium tracking-[-0.015em] text-foreground mb-1.5">
                  {t("form.result.awaitingLogs") || "Awaiting Party Hunt Logs"}
                </div>
                <div className="font-mono text-[12px] text-muted-foreground leading-relaxed max-w-[280px] mx-auto">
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
                  <div className="text-[15px] font-medium tracking-[-0.015em] text-foreground mb-1">
                    Session Breakdown
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {enabledPlayers.length} players active
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 justify-end max-w-[260px]">
                  {sessionData.players.map((player) => (
                    <Button
                      key={player.name}
                      type="button"
                      onClick={() => handleTogglePlayer(player)}
                      className={cn(
                        "font-mono text-[10px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer",
                        player.enabled
                          ? "bg-sage-light border-sage-mid/40 text-sage"
                          : "bg-paper-3 border-border text-muted-foreground opacity-50",
                      )}
                    >
                      {player.name}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Session totals */}
              <div className="grid grid-cols-3 gap-[10px]">
                {[
                  {
                    label: "Total Loot",
                    value: sessionData.players.reduce(
                      (s, p) => s + (p.loot ?? 0),
                      0,
                    ),
                    colorClass: "text-foreground",
                  },
                  {
                    label: "Total Supplies",
                    value: sessionData.players.reduce(
                      (s, p) => s + (p.supplies ?? 0),
                      0,
                    ),
                    colorClass: "text-muted-foreground",
                  },
                  {
                    label: "Total Balance",
                    value: transfers.profitEach * enabledPlayers.length,
                    colorClass: "text-sage",
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="bg-paper-3 border border-border rounded-[var(--radius-sm)] p-3.5"
                  >
                    <div className="font-mono text-[9px] text-muted-foreground mb-1.5 uppercase tracking-[0.1em]">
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
              <div className="flex items-center gap-2.5 bg-sage-light border border-sage-mid/40 rounded-[var(--radius-sm)] px-[14px] py-[10px]">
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
                <div className="font-mono text-[9px] text-muted-foreground mb-2 uppercase tracking-[0.1em]">
                  Player breakdown
                </div>
                <div className="bg-paper border border-border rounded-[var(--radius-sm)] overflow-hidden">
                  <div className="grid grid-cols-[1fr_80px_80px_80px_100px] gap-2 px-[14px] py-[9px] bg-paper-3 border-b border-border">
                    {(
                      [
                        ["Player", "text-left"],
                        ["Loot", "text-right"],
                        ["Supplies", "text-right"],
                        ["Balance", "text-right"],
                        ["Adjustment", "text-right"],
                      ] as [string, string][]
                    ).map(([h, align]) => (
                      <div
                        key={h}
                        className={cn(
                          "font-mono text-[9px] text-muted-foreground uppercase tracking-[0.09em]",
                          align,
                        )}
                      >
                        {h}
                      </div>
                    ))}
                  </div>
                  {enabledPlayers.map((p, i) => {
                    const diff = p.balance - fairShare;
                    const isPos = diff > 1;
                    const isNeg = diff < -1;
                    return (
                      <div
                        key={p.name}
                        className={cn(
                          "grid grid-cols-[1fr_80px_80px_80px_100px] gap-2 px-[14px] py-[11px] items-center",
                          i < enabledPlayers.length - 1 &&
                            "border-b border-border",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-sage-light border border-sage-mid/40 flex items-center justify-center font-mono text-[8px] font-medium text-sage flex-shrink-0">
                            {getInitials(p.name)}
                          </div>
                          <div className="text-[12px] font-medium text-foreground">
                            {p.name}
                          </div>
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground text-right">
                          {formatNumberToLocaleString(p.loot ?? 0, locale)}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground text-right">
                          {formatNumberToLocaleString(p.supplies ?? 0, locale)}
                        </div>
                        <div className="font-mono text-[11px] text-foreground text-right font-medium">
                          {formatNumberToLocaleString(p.balance, locale)}
                        </div>
                        <div className="text-right">
                          <span
                            className={cn(
                              "font-mono text-[10px] font-medium px-2 py-0.5 rounded-full",
                              isPos &&
                                "text-destructive bg-destructive/8 border border-destructive/20",
                              isNeg &&
                                "text-sage bg-sage-light border border-sage-mid/30",
                              !isPos &&
                                !isNeg &&
                                "text-muted-foreground bg-paper-3 border border-border",
                            )}
                          >
                            {isPos
                              ? `−${formatNumberToLocaleString(Math.abs(diff), locale)}`
                              : isNeg
                                ? `+${formatNumberToLocaleString(Math.abs(diff), locale)}`
                                : "Even"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Additional expenses */}
              {enabledPlayers.length > 0 && (
                <div>
                  <div className="font-mono text-[9px] text-muted-foreground mb-2 uppercase tracking-[0.1em]">
                    {t("form.result.addExtraExpenses") ||
                      "Additional expenses (optional)"}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {enabledPlayers.map((player, index) => (
                      <div
                        key={`${player.name}-${index}`}
                        className="flex items-center gap-2 bg-paper-3 border border-border rounded-[var(--radius-sm)] px-3 py-2"
                      >
                        <div className="font-mono text-[10px] text-muted-foreground flex-1 truncate">
                          {player.name}
                        </div>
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
                            className="w-[80px] bg-paper border border-border rounded-[var(--radius-sm)] px-2 py-1 pr-6 font-mono text-[11px] text-foreground outline-none focus:border-sage-mid/60 text-right"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-muted-foreground pointer-events-none">
                            gp
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Required transfers */}
              {transfers.transfers.length > 0 ? (
                <div>
                  <div className="font-mono text-[9px] text-muted-foreground mb-2 uppercase tracking-[0.1em]">
                    {t("form.result.recommendedTransfers") ||
                      "Required transfers"}
                  </div>
                  <div className="flex flex-col gap-[7px]">
                    {transfers.transfers.map((transfer, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 bg-paper border border-border rounded-[var(--radius-sm)] px-4 py-[11px] flex-wrap"
                      >
                        <div className="w-[22px] h-[22px] rounded-full bg-destructive/8 border border-destructive/20 flex items-center justify-center flex-shrink-0">
                          <svg
                            width="9"
                            height="9"
                            fill="none"
                            stroke="var(--color-destructive)"
                            strokeWidth="2"
                            viewBox="0 0 12 12"
                          >
                            <path d="M1 6h10M7 2l4 4-4 4" />
                          </svg>
                        </div>
                        <div className="text-[13px] font-medium text-destructive">
                          {transfer.from}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground flex items-center gap-1">
                          {t("form.result.transfersText") || "pays"}
                          <span className="font-mono font-medium text-[11px] text-foreground bg-paper-3 border border-border px-2 py-0.5 rounded-full ml-0.5">
                            {formatNumberToLocaleString(transfer.amount, locale)}
                          </span>
                          {t("form.result.toText") || "to"}
                        </div>
                        <div className="text-[13px] font-medium text-sage">
                          {transfer.to}
                        </div>
                        <div className="ml-auto flex items-center gap-[7px]">
                          <div className="font-mono text-[10px] text-muted-foreground bg-paper-3 border border-border px-[10px] py-1 rounded-full hidden sm:block">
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
                                : "bg-foreground text-background",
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
                        "px-[18px] py-[10px] rounded-[var(--radius-sm)] text-[12px] font-semibold border-none cursor-pointer transition-colors",
                        copiedFull
                          ? "bg-sage text-white"
                          : "bg-foreground text-background",
                      )}
                    >
                      {copiedFull
                        ? t("form.result.copied") || "Copied!"
                        : t("form.result.copyFull") || "Copy Full Clipboard Message"}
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
                            "font-mono text-[11px] bg-transparent border-none p-0 cursor-pointer transition-colors",
                            copiedPayer === payer
                              ? "text-sage"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {copiedPayer === payer
                            ? `Copied ${payer}!`
                            : `Copy ${payer} transfers`}
                        </Button>
                      ),
                    )}
                  </div>
                </div>
              ) : (
                <div className="font-mono text-[12px] text-muted-foreground p-5 border border-dashed border-border rounded-[var(--radius-sm)] text-center">
                  {t("form.result.balanced") ||
                    "Split is perfectly balanced. No bank transfers needed!"}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
