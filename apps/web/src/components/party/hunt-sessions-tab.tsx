"use client";

import {
  MapPinIcon,
  PlusIcon,
  SwordIcon as SwordsIcon,
  TrashIcon as Trash2Icon,
} from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
  Textarea,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { addHuntSession, deleteHuntSession } from "@/app/actions/party.actions";
import {
  findUnrecognizedPlayerNames,
  getPlayerMappingOptions,
  UNASSIGNED_PLAYER_MAPPING,
} from "@/domains/party-tracking/player-mapping";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  useInvalidatePartyData,
  usePartyHuntSessions,
  useSearchHuntingPlaces,
} from "@/queries/party.queries";
import { parseSessionData } from "@/services/loot-split/parse-players-data";
import { formatDuration, formatShortDate } from "./party-format";

const FIELD_LABEL = "text-[13px] text-ink-2";
const PRIMARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";
const ICON_BUTTON =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

interface HuntSessionsTabProps {
  partyId: string;
  period?: string;
  members?: any[];
}

function parseSessionAnalyzer(raw: string) {
  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "");
  let loot = 0;
  let supplies = 0;
  let totalBalance = 0;
  let huntName = "";
  let duration: number | undefined;

  // Header parsing
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const line = lines[i];
    const sessionMatch = line.match(/Session data:.*?Hunt Session:\s*(.+)/i);
    const durationMatch = line.match(/Session:\s*(\d+):(\d+)(?::(\d+))?/i);
    if (sessionMatch) huntName = sessionMatch[1].trim();
    if (durationMatch) {
      const hours = parseInt(durationMatch[1], 10);
      const minutes = parseInt(durationMatch[2], 10);
      duration = hours * 60 + minutes;
    }
  }

  // Individual player parsing - logic from parse-players-data.ts
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Check if line is a player name (not starting with known header keywords)
    if (
      i >= 6 &&
      !line.startsWith("Session data") &&
      !line.startsWith("Session:") &&
      !line.startsWith("Loot Type:") &&
      !line.startsWith("Loot:") &&
      !line.startsWith("Supplies:") &&
      !line.startsWith("Balance:")
    ) {
      const nameMatch = line.match(/^(.*?)(?: \(Leader\))?$/);
      if (nameMatch?.[1]) {
        // Skip current line (name) and move to values
        try {
          const pLoot = parseInt(
            (lines[++i].split(": ")[1] || "0").replace(/,/g, ""),
            10,
          );
          loot += pLoot;
          const pSupplies = parseInt(
            (lines[++i].split(": ")[1] || "0").replace(/,/g, ""),
            10,
          );
          supplies += pSupplies;
          const pBalance = parseInt(
            (lines[++i].split(": ")[1] || "0").replace(/,/g, ""),
            10,
          );
          totalBalance += pBalance;
          // Skip damage and healing
          i += 2;
        } catch (_e) {
          // If parsing fails for one player, we might be at the end of the list
        }
      }
    }
  }

  return { loot, supplies, balance: totalBalance, huntName, duration };
}

export function HuntSessionsTab({
  partyId,
  period,
  members = [],
}: HuntSessionsTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale() as AppLocale;
  const { data: sessions, isLoading } = usePartyHuntSessions(partyId, period);
  const { invalidateAll } = useInvalidatePartyData();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [rawData, setRawData] = useState("");
  const [huntName, setHuntName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedHunt, setSelectedHunt] = useState(false);
  const [playerMappings, setPlayerMappings] = useState<Record<string, string>>(
    {},
  );
  const [unrecognizedPlayers, setUnrecognizedPlayers] = useState<string[]>([]);

  // Search logic
  const { data: searchResults } = useSearchHuntingPlaces(huntName);

  const handleSelectHunt = (name: string) => {
    setHuntName(name);
    setSelectedHunt(true);
    setShowSuggestions(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let data: Parameters<typeof addHuntSession>[1];
      if (rawData) {
        const parsed = parseSessionAnalyzer(rawData);
        data = {
          huntName: huntName || parsed.huntName || "Unknown Hunt",
          loot: parsed.loot,
          supplies: parsed.supplies,
          balance: parsed.balance,
          duration: parsed.duration,
          rawSessionData: rawData,
          playerMappings: Object.keys(playerMappings).reduce(
            (acc, key) => {
              if (playerMappings[key]) {
                acc[key] = playerMappings[key];
              }
              return acc;
            },
            {} as Record<string, string>,
          ),
        };
      } else {
        data = {
          huntName: huntName || "Unknown Hunt",
          loot: 0,
          supplies: 0,
          balance: 0,
        };
      }

      const result = await addHuntSession(partyId, data);
      if (!result.ok) {
        toast.error(t("sessions.addError"));
        return;
      }
      toast.success(t("sessions.addSuccess"));
      invalidateAll(partyId);
      setDialogOpen(false);
      setRawData("");
      setHuntName("");
      setPlayerMappings({});
      setUnrecognizedPlayers([]);
    } catch {
      toast.error(t("sessions.addError"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (sessionId: string) => {
    try {
      const result = await deleteHuntSession(sessionId);
      if (!result.ok) {
        toast.error(t("sessions.deleteError"));
        return;
      }
      toast.success(t("sessions.deleteSuccess"));
      invalidateAll(partyId);
    } catch {
      toast.error(t("sessions.deleteError"));
    }
  };

  const formatGold = (value: string) => {
    const num = parseInt(value, 10);
    if (Number.isNaN(num)) return "0";
    return formatNumber(num, locale);
  };

  if (isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="ml-auto h-11 w-40 rounded-full" />
        <Skeleton className="h-[320px] rounded-[28px]" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <button type="button" className={PRIMARY_BUTTON}>
              <PlusIcon size={14} aria-hidden="true" />
              {t("sessions.addButton")}
            </button>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[520px]">
            <DialogHeader className="pr-10">
              <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                {t("sessions.addTitle")}
              </DialogTitle>
              <DialogDescription className="text-[14px] text-ink-2">
                {t("sessions.addDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdd} className="flex flex-col gap-3">
              <div className="relative flex flex-col gap-1.5">
                <label htmlFor="hunt-session-name" className={FIELD_LABEL}>
                  {t("sessions.huntNameLabel")}
                </label>
                <Input
                  id="hunt-session-name"
                  value={huntName}
                  onChange={(e) => {
                    setHuntName(e.target.value);
                    setSelectedHunt(false);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder={t("sessions.huntNamePlaceholder")}
                  autoComplete="off"
                />
                {showSuggestions &&
                  searchResults &&
                  searchResults.length > 0 &&
                  !selectedHunt && (
                    <div className="absolute top-full right-0 left-0 z-50 mt-1 flex max-h-56 flex-col overflow-y-auto rounded-[18px] bg-paper-2 p-1.5 shadow-[var(--shadow-lg)]">
                      {searchResults.map((place) => (
                        <button
                          key={place.name}
                          type="button"
                          onClick={() => handleSelectHunt(place.name)}
                          className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[12px] px-3 text-left text-[14px] text-ink transition-colors hover:bg-paper-3 focus-visible:bg-paper-3 focus-visible:outline-none"
                        >
                          <MapPinIcon
                            size={14}
                            className="shrink-0 text-ink-2"
                            aria-hidden="true"
                          />
                          {place.name}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="hunt-session-data" className={FIELD_LABEL}>
                  {t("sessions.sessionDataLabel")}
                </label>
                <Textarea
                  id="hunt-session-data"
                  value={rawData}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRawData(val);
                    const parsed = parseSessionAnalyzer(val);
                    if (parsed.huntName && !huntName) {
                      setHuntName(parsed.huntName);
                    }
                    const parsedData = parseSessionData(val);
                    if (
                      typeof parsedData !== "string" &&
                      parsedData.players &&
                      members
                    ) {
                      const memberNames = members.map(
                        (member) => member.character.name,
                      );
                      const unrecognized = findUnrecognizedPlayerNames(
                        parsedData.players,
                        memberNames,
                      );
                      setUnrecognizedPlayers(unrecognized);
                      const initialMappings: Record<string, string> = {};
                      unrecognized.forEach((name) => {
                        initialMappings[name] = "";
                      });
                      setPlayerMappings(initialMappings);
                    } else {
                      setUnrecognizedPlayers([]);
                      setPlayerMappings({});
                    }
                  }}
                  placeholder={t("sessions.sessionDataPlaceholder")}
                  className="h-40 font-mono text-[12px] sm:text-[12px]"
                />
              </div>

              {unrecognizedPlayers.length > 0 && (
                <div className="flex flex-col gap-3 rounded-[20px] bg-paper-3 p-4">
                  <div>
                    <h4 className="text-[15px] font-semibold text-ink">
                      {t("sessions.playerMappings.title")}
                    </h4>
                    <p
                      id="guest-mapping-description"
                      className="mt-1 text-[13px] text-ink-2"
                    >
                      {t("sessions.playerMappings.description")}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    {unrecognizedPlayers.map((name) => (
                      <div
                        key={name}
                        className="flex items-center justify-between gap-3 text-[14px]"
                      >
                        <span className="max-w-[150px] truncate font-medium text-ink">
                          {name}
                        </span>
                        <Select
                          value={
                            playerMappings[name] || UNASSIGNED_PLAYER_MAPPING
                          }
                          onValueChange={(value) =>
                            setPlayerMappings({
                              ...playerMappings,
                              [name]:
                                value === UNASSIGNED_PLAYER_MAPPING
                                  ? ""
                                  : value,
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label={t("sessions.playerMappings.label", {
                              name,
                            })}
                            aria-describedby="guest-mapping-description"
                            size="sm"
                            className="w-auto min-w-0 flex-1 bg-paper-2 sm:max-w-[240px]"
                          >
                            <SelectValue
                              placeholder={t(
                                "sessions.playerMappings.guestOption",
                              )}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {getPlayerMappingOptions(
                              members.map((member) => member.character.name),
                              t("sessions.playerMappings.guestOption"),
                            ).map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className={cn(PRIMARY_BUTTON, "mt-2 w-full")}
              >
                {loading ? t("sessions.adding") : t("sessions.addButton")}
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {!sessions || sessions.length === 0 ? (
        <EmptyState
          tone="surface"
          className="rounded-[28px]"
          icon={<SwordsIcon size={32} />}
          title={t("sessions.noSessions")}
          description={t("sessions.addDescription")}
        />
      ) : (
        <div
          data-reveal=""
          className="rounded-[28px] bg-paper-2 p-3 shadow-[var(--shadow)] sm:p-4"
        >
          <SoftTable minWidth={640}>
            <SoftTableHead>
              <tr>
                <SoftTableHeaderCell>
                  {t("sessions.table.name")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell>
                  {t("sessions.table.date")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("sessions.table.loot")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("sessions.table.supplies")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("sessions.table.balance")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("sessions.table.duration")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell className="w-14">
                  <span className="sr-only">{t("sessions.table.actions")}</span>
                </SoftTableHeaderCell>
              </tr>
            </SoftTableHead>
            <SoftTableBody>
              {sessions.map((s) => {
                const positive = parseInt(s.balance, 10) >= 0;
                return (
                  <SoftTableRow key={s.id}>
                    <SoftTableCell className="text-[14px] font-medium">
                      {s.huntName}
                    </SoftTableCell>
                    <SoftTableCell className="whitespace-nowrap text-[14px] text-ink-2">
                      {formatShortDate(s.huntDate, locale)}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="whitespace-nowrap text-[14px] text-ink-2"
                    >
                      {formatGold(s.loot)}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="whitespace-nowrap text-[14px] text-ink-2"
                    >
                      {formatGold(s.supplies)}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className={cn(
                        "whitespace-nowrap text-[14px] font-semibold",
                        positive ? "text-brand-text" : "text-danger",
                      )}
                    >
                      {formatGold(s.balance)}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="whitespace-nowrap text-[14px] text-ink-2"
                    >
                      {s.duration ? formatDuration(s.duration) : "—"}
                    </SoftTableCell>
                    <SoftTableCell align="right" className="py-0.5 pr-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        aria-label={t("sessions.deleteLabel", {
                          hunt: s.huntName,
                        })}
                        className={ICON_BUTTON}
                      >
                        <Trash2Icon size={16} aria-hidden="true" />
                      </button>
                    </SoftTableCell>
                  </SoftTableRow>
                );
              })}
            </SoftTableBody>
          </SoftTable>
        </div>
      )}
    </div>
  );
}
