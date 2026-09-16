"use client";

import {
  MapPinIcon,
  PlusIcon,
  SwordIcon as SwordsIcon,
  TrashIcon as Trash2Icon,
} from "@phosphor-icons/react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
import {
  useInvalidatePartyData,
  usePartyHuntSessions,
  useSearchHuntingPlaces,
} from "@/queries/party.queries";
import { parseSessionData } from "@/services/loot-split/parse-players-data";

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
  const locale = useLocale();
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
    return num.toLocaleString(locale);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin h-8 w-8 border-2 border-ink border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <button className="inline-flex items-center gap-1.5 bg-ink text-paper font-sans text-[13px] font-medium rounded-sm px-4 py-2 cursor-pointer transition-opacity hover:opacity-90">
              <PlusIcon size={14} />
              {t("sessions.addButton")}
            </button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader className="mb-4 mt-4">
              <DialogTitle className="text-2xl font-sans font-medium">
                {t("sessions.addTitle")}
              </DialogTitle>
              <DialogDescription className="text-ink-3">
                {t("sessions.addDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2 relative">
                <Label htmlFor="hunt-session-name">
                  {t("sessions.huntNameLabel")}
                </Label>
                <Input
                  id="hunt-session-name"
                  value={huntName}
                  onChange={(e) => {
                    setHuntName(e.target.value);
                    setSelectedHunt(false);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  // onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  placeholder={t("sessions.huntNamePlaceholder")}
                />
                {showSuggestions &&
                  searchResults &&
                  searchResults.length > 0 &&
                  !selectedHunt && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-paper-2 border border-border rounded-md max-h-48 overflow-y-auto">
                      {searchResults.map((place) => (
                        <Button
                          key={place.name}
                          type="button"
                          onClick={() => handleSelectHunt(place.name)}
                          className="w-full text-left px-3 py-2 hover:bg-accent/50 text-sm transition-colors flex items-center gap-2"
                        >
                          <MapPinIcon size={14} className="text-ink-3" />
                          {place.name}
                        </Button>
                      ))}
                    </div>
                  )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="hunt-session-data">
                  {t("sessions.sessionDataLabel")}
                </Label>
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
                  className="h-40 font-mono text-sm"
                />
              </div>

              {unrecognizedPlayers.length > 0 && (
                <div className="p-4 rounded-md bg-accent/50 border border-border space-y-3">
                  <div>
                    <h4 className="text-sm font-medium text-ink">
                      {t("sessions.playerMappings.title")}
                    </h4>
                    <p
                      id="guest-mapping-description"
                      className="mt-1 text-xs text-ink-3"
                    >
                      {t("sessions.playerMappings.description")}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {unrecognizedPlayers.map((name) => (
                      <div
                        key={name}
                        className="flex items-center justify-between gap-4 text-sm"
                      >
                        <span className="font-mono text-ink-3 truncate max-w-[150px]">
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
                            className="px-2 py-1 text-sm"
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
              <Button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg py-5"
              >
                {loading ? t("sessions.adding") : t("sessions.addButton")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {!sessions || sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-md bg-paper-2">
          <SwordsIcon className="h-8 w-8 text-ink-4 mb-3" />
          <p className="font-mono text-[12px] text-ink-3">
            {t("sessions.noSessions")}
          </p>
        </div>
      ) : (
        <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="w-full text-sm">
              <TableHeader>
                <TableRow className="border-b border-border bg-paper-3">
                  <TableHead className="text-left px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.name")}
                  </TableHead>
                  <TableHead className="text-left px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.date")}
                  </TableHead>
                  <TableHead className="text-right px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.loot")}
                  </TableHead>
                  <TableHead className="text-right px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.supplies")}
                  </TableHead>
                  <TableHead className="text-right px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.balance")}
                  </TableHead>
                  <TableHead className="text-right px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("sessions.table.duration")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow
                    key={s.id}
                    className="border-b border-border hover:bg-paper-3 transition-colors"
                  >
                    <TableCell className="px-4 py-3 text-[13px] font-medium text-ink">
                      {s.huntName}
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono text-[12px] text-ink-3">
                      {new Date(s.huntDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] text-ink-2">
                      {formatGold(s.loot)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] text-terra">
                      {formatGold(s.supplies)}
                    </TableCell>
                    <TableCell
                      className={`px-4 py-3 text-right font-mono text-[12px] ${parseInt(s.balance, 10) >= 0 ? "text-ink" : "text-terra"}`}
                    >
                      {formatGold(s.balance)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] text-ink-2">
                      {s.duration
                        ? `${Math.floor(s.duration / 60)}h ${s.duration % 60}m`
                        : "—"}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(s.id)}
                        className="text-ink-4 hover:text-ink-2 transition-colors p-1 cursor-pointer"
                      >
                        <Trash2Icon size={14} />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
