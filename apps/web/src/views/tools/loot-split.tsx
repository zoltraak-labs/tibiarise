"use client";

import { Label, Switch } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { CountUp } from "@/components/shared/count-up";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import { trackToolUsedOnce } from "@/lib/analytics";
import { type AppLocale, formatNumber } from "@/lib/format";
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
import {
  damageShare,
  perHour,
  sessionHours,
} from "@/services/loot-split/session-stats";

/** Invented party: one player looted most of it and owes the others. */
const EXAMPLE_LOG = `Session data: From 2026-12-20, 20:10:00 to 2026-12-20, 22:42:00
Session: 02:32h
Loot Type: Leader
Loot: 18,450,000
Supplies: 6,230,000
Balance: 12,220,000
Knight Example (Leader)
\tLoot: 11,900,000
\tSupplies: 1,840,000
\tBalance: 10,060,000
\tDamage: 41,200,000
\tHealing: 18,700,000
Druid Example
\tLoot: 2,150,000
\tSupplies: 1,620,000
\tBalance: 530,000
\tDamage: 38,900,000
\tHealing: 29,400,000
Sorcerer Example
\tLoot: 3,100,000
\tSupplies: 1,490,000
\tBalance: 1,610,000
\tDamage: 57,300,000
\tHealing: 4,100,000
Paladin Example
\tLoot: 1,300,000
\tSupplies: 1,280,000
\tBalance: 20,000
\tDamage: 49,800,000
\tHealing: 7,900,000`;

export default function LootSplitView() {
  const t = useTranslations("LootSplitPage");
  const tools = useTranslations("ToolsPage");
  const locale = useLocale() as AppLocale;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [rawText, setRawText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [extraExpensesEnabled, setExtraExpensesEnabled] = useState(false);
  const [pasteError, setPasteError] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData>();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedFull, setCopiedFull] = useState(false);
  const [expenses, setExpenses] = useState<Record<string, number>>({});
  const [removedPlayerNames, setRemovedPlayerNames] = useState<string[]>([]);
  const [aggregationEnabled, setAggregationEnabled] = useState(false);
  const [playerMappings, setPlayerMappings] = useState<Record<string, string>>(
    {},
  );

  // Characters played by the same person count as one participant: the
  // balance of each source is added to the character it is counted under.
  const mappedPlayers = applyPlayerMappings(
    sessionData?.players ?? [],
    aggregationEnabled ? playerMappings : undefined,
  );
  const appliedMappings = aggregationEnabled
    ? Object.entries(playerMappings)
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
  // Exact balance of everyone still in the split, after extra expenses.
  const splitBalance = adjustedPlayers
    .filter((player) => player.enabled)
    .reduce((sum, player) => sum + player.balance, 0);
  const fairShare =
    enabledPlayers.length > 0
      ? Math.round(splitBalance / enabledPlayers.length)
      : 0;

  // Profit per hour and damage share, from the analyzer's duration and stats.
  const hours = sessionHours(sessionData?.duration ?? "");
  const profitPerHourEach = perHour(fairShare, hours);
  const totalDamage = enabledPlayers.reduce(
    (sum, player) => sum + player.damage,
    0,
  );
  const formatShare = (value: number) =>
    new Intl.NumberFormat(locale === "en" ? "en-US" : locale, {
      style: "percent",
      maximumFractionDigits: 0,
    }).format(value);

  function copyTransfer(text: string, index: number) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedIdx(index);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  function transferCmd(t: Transfer) {
    return `transfer ${t.amount} to ${t.to}`;
  }

  function applyText(text: string, { example = false } = {}) {
    setRawText(text);
    setPasteError(false);
    const parsed = parseSessionData(text);
    if (typeof parsed === "string") {
      setPasteError(true);
      return;
    }
    setSessionData(parsed);
    // Looking at the example is not a use of the tool.
    if (!example) trackToolUsedOnce("loot_split");
    setExpenses({});
    setRemovedPlayerNames([]);
    setPlayerMappings({});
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
      setRemovedPlayerNames([]);
      setPlayerMappings({});
      return;
    }
    const parsed = parseSessionData(text);
    if (typeof parsed === "string") {
      setPasteError(true);
      return;
    }
    setSessionData(parsed);
    trackToolUsedOnce("loot_split");
    setExpenses({});
    setRemovedPlayerNames([]);
    setPlayerMappings({});
  }

  function handleClear() {
    setRawText("");
    setSessionData(undefined);
    setPasteError(false);
    setExpenses({});
    setRemovedPlayerNames([]);
    setPlayerMappings({});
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

  function handleAddExtraExpense(name: string, value: number) {
    setExpenses((current) => ({ ...current, [name]: value }));
  }

  // A ready-to-paste message for the party chat: the share, then who pays whom.
  function copyPartyMessage() {
    if (!transfers) return;
    const lines = [
      t("form.result.chatHeader", { v: fmt(fairShare) }),
      ...transfers.transfers.map((transfer) =>
        t("form.result.chatLine", {
          from: transfer.from,
          command: transferCmd(transfer),
        }),
      ),
    ];
    navigator.clipboard.writeText(lines.join("\n")).catch(() => {});
    setCopiedFull(true);
    setTimeout(() => setCopiedFull(false), 1800);
    toast(t("form.result.copied"));
  }

  function formatDuration(raw: string) {
    const match = raw.match(/(\d+):(\d+)/);
    if (!match) return raw;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    return minutes
      ? `${hours}h${String(minutes).padStart(2, "0")}`
      : `${hours}h`;
  }

  const paidBy = (name: string) =>
    transfers?.transfers
      .filter((tr) => tr.from === name)
      .reduce((sum, tr) => sum + tr.amount, 0) ?? 0;
  const receivedBy = (name: string) =>
    transfers?.transfers
      .filter((tr) => tr.to === name)
      .reduce((sum, tr) => sum + tr.amount, 0) ?? 0;
  const fmt = (value: number) => formatNumber(value, locale);

  const SOFT_PILL =
    "inline-flex min-h-11 items-center justify-center rounded-full bg-paper-3 px-[18px] text-[14px] text-ink press hover:opacity-80";

  return (
    <div className={TOOL_PAGE_CLASS}>
      <ToolHeader
        backLabel={tools("heading")}
        title={t("heading")}
        description={t("tagline")}
      />

      <div className="flex flex-wrap items-start gap-4">
        {/* ── Left: log and settings ── */}
        <section
          aria-labelledby="ls-log"
          className="min-w-0 flex-[1_1_380px] rounded-[32px] bg-paper-2 p-[22px] shadow-[var(--shadow)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ls-log" className="text-[15px] font-semibold text-ink">
              {t("form.session.title")}
            </h2>
            {sessionData ? (
              <span
                role="status"
                className="rounded-full bg-brand-tint px-2.5 py-[3px] text-[12px] text-brand-text"
              >
                {t("form.session.read", { n: players.length })}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => applyText(EXAMPLE_LOG, { example: true })}
                className="press min-h-11 rounded-full bg-paper-3 px-3 text-[12px] text-ink hover:opacity-80 sm:min-h-8"
              >
                {t("form.session.useExample")}
              </button>
            )}
          </div>

          <textarea
            id="hunt-session-textarea"
            ref={textareaRef}
            aria-label={t("form.session.logLabel")}
            aria-describedby="hunt-session-help"
            aria-invalid={pasteError || undefined}
            rows={13}
            value={rawText}
            placeholder={t("form.session.placeholder")}
            onChange={handleTextChange}
            onPaste={(e) => {
              // applyText already puts the text in the box; letting the
              // browser insert it too pasted it twice.
              e.preventDefault();
              applyText(e.clipboardData.getData("text"));
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "mt-3.5 w-full resize-y rounded-[20px] border-0 bg-paper-3 px-4 py-3.5 font-mono text-base leading-[1.6] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-brand sm:text-[12px]",
              isDragging && "ring-2 ring-brand",
              pasteError && "ring-2 ring-danger",
            )}
          />
          <p id="hunt-session-help" className="mt-2 text-[12px] text-ink-3">
            {t("form.session.description")}
          </p>
          {pasteError && (
            <p role="alert" className="mt-2 text-[13px] text-danger">
              {t("form.session.error")}
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleClipboardPaste}
              className="press flex h-11 flex-1 items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-paper hover:opacity-90"
            >
              {t("form.result.pasteClipboard")}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="press h-11 rounded-full bg-paper-3 px-4 text-[14px] text-ink hover:opacity-80"
            >
              {t("form.session.clear")}
            </button>
          </div>

          <div className="mt-[18px] flex flex-col gap-3 border-t border-border pt-4">
            <div className="text-[13px] text-ink-3">
              {t("form.advanced.title")}
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label
                  htmlFor="extra-expenses"
                  className="text-[14px] font-medium text-ink"
                >
                  {t("form.result.addExtraExpenses")}
                </Label>
                <p
                  id="extra-expenses-description"
                  className="text-[12px] text-ink-3"
                >
                  {t("form.result.addExtraExpensesDescription")}
                </p>
              </div>
              <Switch
                id="extra-expenses"
                checked={extraExpensesEnabled}
                onCheckedChange={(checked) => {
                  setExtraExpensesEnabled(checked);
                  if (!checked) setExpenses({});
                }}
                aria-describedby="extra-expenses-description"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <Label
                  htmlFor="character-aggregation"
                  className="text-[14px] font-medium text-ink"
                >
                  {t("form.advanced.aggregationLabel")}
                </Label>
                <p
                  id="character-aggregation-description"
                  className="text-[12px] text-ink-3"
                >
                  {t("form.advanced.description")}
                </p>
              </div>
              <Switch
                id="character-aggregation"
                checked={aggregationEnabled}
                onCheckedChange={(checked) => {
                  setAggregationEnabled(checked);
                  if (!checked) setPlayerMappings({});
                }}
                aria-describedby="character-aggregation-description"
              />
            </div>
            {aggregationEnabled && !sessionData && (
              <p className="text-[12px] text-ink-3">
                {t("form.advanced.awaitingSession")}
              </p>
            )}
            {aggregationEnabled && sessionData && (
              <ul className="flex flex-col gap-2">
                {sessionData.players.map((player) => {
                  const isDestination = isMappingDestination(
                    player.name,
                    playerMappings,
                  );
                  return (
                    <li
                      key={player.name}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="min-w-0 truncate text-[13px] text-ink">
                        {player.name}
                      </span>
                      <select
                        aria-label={t("form.advanced.mappingLabel", {
                          name: player.name,
                        })}
                        value={playerMappings[player.name] || player.name}
                        disabled={isDestination}
                        onChange={(e) =>
                          handlePlayerMapping(player.name, e.target.value)
                        }
                        className="select-pill h-9 w-[180px] shrink-0 rounded-full border-0 bg-paper-3 pl-3.5 text-[13px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
                      >
                        <option value={player.name}>
                          {t("form.advanced.ownCharacter")}
                        </option>
                        {getAvailableMappingDestinations(
                          sessionData.players,
                          playerMappings,
                          player.name,
                        ).map((destination) => (
                          <option
                            key={destination.name}
                            value={destination.name}
                          >
                            {destination.name}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            )}
            {appliedMappings.length > 0 && (
              <div aria-live="polite">
                <p className="mb-2 text-[12px] text-ink-3">
                  {t("form.advanced.summary", {
                    count: appliedMappings.length,
                  })}
                </p>
                <ul className="flex flex-wrap gap-2">
                  {appliedMappings.map(([source, destination]) => (
                    <li
                      key={source}
                      className="rounded-full bg-brand-tint px-2.5 py-1 text-[12px] text-brand-text"
                    >
                      {source} → {destination}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* ── Right: results ── */}
        <section
          aria-labelledby="ls-result"
          className="flex min-w-0 flex-[1.4_1_520px] flex-col gap-4"
        >
          {!sessionData || !transfers ? (
            <div className="rounded-[32px] bg-paper-2 p-8 text-center shadow-[var(--shadow)]">
              <h2
                id="ls-result"
                className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {t("form.result.awaitingLogs")}
              </h2>
              <p className="mx-auto mt-2 max-w-[360px] text-[14px] text-ink-3">
                {t("form.result.description")}
              </p>
              <ol className="mx-auto mt-4 max-w-[360px] space-y-1 text-left text-[13px] text-ink-3">
                <li>{t("form.session.step1")}</li>
                <li>{t("form.session.step2")}</li>
              </ol>
            </div>
          ) : (
            <>
              <div
                data-reveal=""
                className="rounded-[32px] bg-paper-2 p-[26px] shadow-[var(--shadow)]"
                style={{
                  backgroundImage:
                    "radial-gradient(80% 120% at 100% 0%, color-mix(in srgb, var(--brand) 20%, transparent), transparent 60%)",
                }}
              >
                <h2
                  id="ls-result"
                  className="text-[13px] font-normal text-ink-3"
                >
                  {t("form.result.eachGets")}
                </h2>
                <div className="flex items-baseline gap-2">
                  <span
                    className="font-display text-[48px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums text-ink sm:text-[62px]"
                    style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
                  >
                    <CountUp value={fairShare} format={fmt} />
                  </span>
                  <span className="text-[18px] text-ink-3">gp</span>
                </div>
                <ul className="mt-3.5 flex flex-wrap gap-2 text-[13px] text-ink">
                  {[
                    t("form.result.chips.balance", { v: fmt(splitBalance) }),
                    t("form.result.chips.loot", {
                      v: fmt(sessionData.totalLoot),
                    }),
                    t("form.result.chips.supplies", {
                      v: fmt(sessionData.totalSupplies),
                    }),
                    profitPerHourEach !== 0
                      ? t("form.result.chips.perHour", {
                          v: fmt(profitPerHourEach),
                        })
                      : null,
                    sessionData.duration
                      ? t("form.result.chips.duration", {
                          v: formatDuration(sessionData.duration),
                        })
                      : null,
                  ]
                    .filter(Boolean)
                    .map((chip) => (
                      <li
                        key={chip}
                        className="rounded-full bg-paper-3 px-3 py-[5px]"
                      >
                        {chip}
                      </li>
                    ))}
                </ul>
              </div>

              <div
                data-reveal=""
                className="rounded-[32px] bg-paper-2 p-[22px] shadow-[var(--shadow)]"
              >
                <h3 className="mb-3 text-[15px] font-semibold text-ink">
                  {t("form.result.transfers")}
                </h3>
                {transfers.transfers.length > 0 ? (
                  <>
                    <ul className="flex flex-col gap-2">
                      {transfers.transfers.map((transfer, i) => (
                        <li
                          key={i}
                          className="flex flex-wrap items-center gap-3 rounded-[22px] bg-paper-3 p-3"
                        >
                          <span className="font-semibold text-ink">
                            {transfer.from}
                          </span>
                          <span className="inline-flex items-center gap-2 rounded-full bg-brand px-3.5 py-1.5 font-semibold tabular-nums text-[#0d0e10]">
                            {fmt(transfer.amount)}{" "}
                            <span aria-hidden="true">→</span>
                            <span className="sr-only">
                              {t("form.result.toText")}
                            </span>
                          </span>
                          <span className="flex-1 font-semibold text-ink">
                            {transfer.to}
                          </span>
                          <code className="max-w-full break-all rounded-[14px] bg-paper-2 px-2.5 py-1.5 font-mono text-[12px] text-ink-3 sm:rounded-full">
                            {transferCmd(transfer)}
                          </code>
                          <button
                            type="button"
                            aria-label={t("form.result.copyCommandFor", {
                              command: transferCmd(transfer),
                            })}
                            onClick={() =>
                              copyTransfer(transferCmd(transfer), i)
                            }
                            className="press min-h-11 rounded-full bg-ink px-3.5 text-[13px] text-paper hover:opacity-90 sm:min-h-[34px]"
                          >
                            {copiedIdx === i
                              ? t("form.result.copiedShort")
                              : t("form.result.copy")}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={copyPartyMessage}
                      className={`${SOFT_PILL} mt-2`}
                    >
                      {copiedFull
                        ? t("form.result.copiedShort")
                        : t("form.result.copyFull")}
                    </button>
                  </>
                ) : (
                  <p className="rounded-[22px] bg-paper-3 p-4 text-center text-[14px] text-ink-3">
                    {t("form.result.balanced")}
                  </p>
                )}
              </div>

              <div
                data-reveal=""
                className="rounded-[32px] bg-paper-2 p-[22px] shadow-[var(--shadow)]"
              >
                <h3 className="mb-2 text-[15px] font-semibold text-ink">
                  {t("form.result.byPlayer")}
                </h3>
                <ul>
                  {[...adjustedPlayers].map((player) => {
                    const removed = !player.enabled;
                    const pays = removed ? 0 : paidBy(player.name);
                    const gets = removed ? 0 : receivedBy(player.name);
                    return (
                      <li
                        key={player.name}
                        className={cn(
                          "flex flex-wrap items-center gap-3 border-t border-border py-2.5",
                          removed && "opacity-50",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-paper-3 text-[13px] font-semibold text-ink"
                        >
                          {player.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block truncate font-medium text-ink",
                              removed && "line-through",
                            )}
                          >
                            {player.name}
                          </span>
                          <span className="block text-[12px] text-ink-3">
                            {removed
                              ? t("form.result.excluded")
                              : t("form.result.huntBalance", {
                                  v: fmt(
                                    player.balance +
                                      (expenses[player.name] || 0),
                                  ),
                                })}
                          </span>
                          {!removed &&
                            (player.damage > 0 || player.healing > 0) && (
                              <span className="block text-[12px] tabular-nums text-ink-3">
                                {t("form.result.combat", {
                                  damage: fmt(player.damage),
                                  share: formatShare(
                                    damageShare(player.damage, totalDamage),
                                  ),
                                  healing: fmt(player.healing),
                                })}
                              </span>
                            )}
                        </span>
                        {extraExpensesEnabled && !removed && (
                          <label className="flex items-center gap-1.5 text-[12px] text-ink-3">
                            <span className="sr-only">
                              {t("form.result.extraFor", { name: player.name })}
                            </span>
                            <input
                              type="number"
                              min={0}
                              inputMode="numeric"
                              placeholder="0"
                              value={expenses[player.name] || ""}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                handleAddExtraExpense(
                                  player.name,
                                  Number.isNaN(val) ? 0 : Math.max(0, val),
                                );
                              }}
                              className="h-9 w-24 rounded-full border-0 bg-paper-3 px-3 text-right text-[13px] tabular-nums text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
                            />
                            gp
                          </label>
                        )}
                        {!removed && (
                          <span
                            className={cn(
                              "rounded-full px-3 py-1 text-[13px] font-semibold tabular-nums",
                              pays > 0 &&
                                "bg-[#FFEDE3] text-[#B94A14] dark:bg-[#2E1D14] dark:text-[#FFA676]",
                              gets > 0 && "bg-brand-tint text-brand-text",
                              pays === 0 &&
                                gets === 0 &&
                                "bg-paper-3 text-ink-3",
                            )}
                          >
                            {pays > 0
                              ? t("form.result.pays", { v: fmt(pays) })
                              : gets > 0
                                ? t("form.result.receives", { v: fmt(gets) })
                                : t("form.result.even")}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={
                            removed
                              ? t("form.result.restoreFor", {
                                  name: player.name,
                                })
                              : t("form.result.removeFor", {
                                  name: player.name,
                                })
                          }
                          onClick={() => handleTogglePlayer(player.name)}
                          className="press min-h-11 rounded-full bg-paper-3 px-3 text-[12px] text-ink hover:opacity-80 sm:min-h-8"
                        >
                          {removed
                            ? t("form.result.restore")
                            : t("form.result.remove")}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
      <PartnershipCard placement="loot-split-results" className="mt-2" />
    </div>
  );
}
