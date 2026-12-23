import {
  prepareMappedHuntSessions,
  type StoredPlayerMappings,
} from "@/domains/party-tracking/player-mapping";

export type ProfitModality = "all" | "party" | "solo";
export type ProfitGranularity = "day" | "hunt";
export type ProfitMetric = "total" | "rate" | "time";

export interface UnifiedProfitEntry {
  id: string;
  type: "solo" | "party" | "drop";
  huntName: string;
  huntDate: string; // ISO string
  huntDay: string; // YYYY-MM-DD
  huntDuration: number; // in minutes
  netProfit: number; // gold pieces (can be negative for waste)
  grossProfit: number; // gold pieces
  xpGained: number | null;
  hourlyRate: number; // gp/h (0 if duration is 0)
  meta: {
    // Solo specific
    preyCardsUsed?: number;
    boostsValue?: number;
    preyWildcards?: number | null;
    boostTibiaCoins?: number | null;
    tibiaCoinValue?: number;
    // Party specific
    partyId?: string;
    partyName?: string;
    partySlug?: string | null;
    totalTeamBalance?: number;
    memberCount?: number;
    shareFraction?: string;
    isFairShare?: boolean;
    // Drop specific
    itemName?: string;
    itemId?: number | null;
    sold?: boolean;
    totalValue?: number;
  };
}

export interface UnifiedProfitDay {
  dateKey: string; // YYYY-MM-DD
  dateLabel: string; // e.g. "22/10"
  totalNetProfit: number;
  totalDurationMinutes: number;
  hourlyRate: number; // gp/h
  partyCount: number;
  soloCount: number;
  dropCount: number;
  partyNetProfit: number;
  soloNetProfit: number;
  entries: UnifiedProfitEntry[];
}

export interface UnifiedProfitSummary {
  totalNetProfit: number;
  partyNetProfit: number;
  soloNetProfit: number;
  grossProfit: number;
  preyAndBoostsCost: number;
  totalHunts: number;
  partyHunts: number;
  soloHunts: number;
  totalDurationMinutes: number;
  hourlyRate: number; // gp/h
  partySharePct: number; // 0..100
  soloSharePct: number; // 0..100
  activeDaysCount: number;
  bestDay: { dateKey: string; netProfit: number } | null;
  bestHunt: UnifiedProfitEntry | null;
  partyBreakdown: Array<{
    partyId: string;
    partyName: string;
    partySlug: string | null;
    netProfit: number;
    huntCount: number;
    dropCount: number;
  }>;
  respawnBreakdown: Array<{
    name: string;
    netProfit: number;
    huntCount: number;
  }>;
  availableMonths: Array<{
    key: string; // YYYY-MM
    label: string;
    count: number;
  }>;
}

/** A sold drop is gold, not a hunt: it adds to totals, never to hunt counts. */
export const isHunt = (entry: Pick<UnifiedProfitEntry, "type">) =>
  entry.type !== "drop";

const normalizeName = (name: string) => name.trim().toLowerCase();

export function toDayKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toMonthKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatDayLabel(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length < 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

/**
 * Calculates hourly rate (gp/h), returns 0 when duration is 0 or negative.
 */
export function calculateHourlyRate(
  netProfit: number,
  durationMinutes: number,
): number {
  if (durationMinutes <= 0) return 0;
  return Math.round(netProfit / (durationMinutes / 60));
}

export function soloEntryToUnified(entry: {
  id: string;
  characterId: string;
  huntName: string;
  huntDate: Date | string;
  profit: bigint | number;
  preyCardsUsed: number;
  boostsValue: number;
  preyWildcards?: number | null;
  boostTibiaCoins?: number | null;
  tibiaCoinValue: bigint | number;
  netProfit: bigint | number;
  huntDuration?: number | null;
  xpGained?: bigint | number | null;
}): UnifiedProfitEntry {
  const dateStr =
    typeof entry.huntDate === "string"
      ? entry.huntDate
      : entry.huntDate.toISOString();
  const dayKey = toDayKey(dateStr);
  const duration = Number(entry.huntDuration) || 0;
  const net = Number(entry.netProfit);
  const gross = Number(entry.profit);

  return {
    id: entry.id,
    type: "solo",
    huntName: entry.huntName || "Hunt Solo",
    huntDate: dateStr,
    huntDay: dayKey,
    huntDuration: duration,
    netProfit: net,
    grossProfit: gross,
    xpGained:
      entry.xpGained !== null && entry.xpGained !== undefined
        ? Number(entry.xpGained)
        : null,
    hourlyRate: calculateHourlyRate(net, duration),
    meta: {
      preyCardsUsed: Number(entry.preyCardsUsed) || 0,
      boostsValue: Number(entry.boostsValue) || 0,
      preyWildcards: entry.preyWildcards ?? null,
      boostTibiaCoins: entry.boostTibiaCoins ?? null,
      tibiaCoinValue: Number(entry.tibiaCoinValue) || 0,
    },
  };
}

/**
 * Parsed analyser of every session, by session id. Each party is prepared as
 * a whole so a player mapped in one hunt is recognised in its other hunts.
 */
function preparePartySessions(
  sessions: Array<{
    id: string;
    rawSessionData?: string | null;
    playerMappings?: StoredPlayerMappings | unknown;
    party: {
      id: string;
      members: Array<{
        characterId: string;
        character?: { name: string; formerNames?: string[] | null };
      }>;
    };
  }>,
) {
  const byParty = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const list = byParty.get(session.party.id) ?? [];
    list.push(session);
    byParty.set(session.party.id, list);
  }

  return new Map(
    [...byParty.values()].flatMap((partySessions) => {
      const roster = partySessions[0].party.members.map((member) => ({
        characterId: member.characterId,
        name: member.character?.name ?? "",
        formerNames: member.character?.formerNames ?? [],
      }));
      return prepareMappedHuntSessions(
        partySessions.map((session) => ({
          id: session.id,
          rawSessionData: session.rawSessionData ?? null,
          playerMappings:
            (session.playerMappings as StoredPlayerMappings) ?? null,
        })),
        roster,
      ).sessions.map((session) => [session.id, session] as const);
    }),
  );
}

export function extractCharacterPartyShare({
  characterId,
  characterName,
  formerNames = [],
  sessions,
  drops = [],
}: {
  characterId: string;
  characterName: string;
  formerNames?: string[];
  sessions: Array<{
    id: string;
    partyId: string;
    huntName: string;
    huntDate: Date | string;
    duration?: number | null;
    loot?: bigint | number;
    supplies?: bigint | number;
    balance?: bigint | number;
    rawSessionData?: string | null;
    playerMappings?: StoredPlayerMappings | unknown;
    party: {
      id: string;
      name: string;
      slug?: string | null;
      members: Array<{
        characterId: string;
        character?: { name: string; formerNames?: string[] | null };
      }>;
    };
  }>;
  drops?: Array<{
    id: string;
    partyId: string;
    itemName: string;
    itemId?: number | null;
    quantity?: number;
    value: bigint | number;
    source?: string | null;
    sold: boolean;
    droppedAt: Date | string;
    currency: "GOLD" | "TIBIA_COIN";
    characterName?: string | null;
    party: {
      id: string;
      name: string;
      slug?: string | null;
      members: Array<{ characterId: string }>;
    };
  }>;
}): UnifiedProfitEntry[] {
  const unifiedEntries: UnifiedProfitEntry[] = [];
  const validNames = new Set<string>([
    normalizeName(characterName),
    ...formerNames.map(normalizeName),
  ]);

  const preparedSessions = preparePartySessions(sessions);

  for (const session of sessions) {
    const dateStr =
      typeof session.huntDate === "string"
        ? session.huntDate
        : session.huntDate.toISOString();
    const dayKey = toDayKey(dateStr);
    const memberCount = Math.max(1, session.party.members.length);
    const totalBalance = Number(session.balance ?? 0);

    if (session.rawSessionData) {
      const parsedSession = preparedSessions.get(session.id);
      if (parsedSession && parsedSession.players.length > 0) {
        // Find if this character participated
        const participatedPlayer = parsedSession.players.find(
          (p) =>
            validNames.has(normalizeName(p.name)) || p.name === characterName,
        );

        if (participatedPlayer) {
          const fairShare = Math.floor(parsedSession.transfersData.profitEach);
          const duration = Number(session.duration) || 0;

          unifiedEntries.push({
            id: session.id,
            type: "party",
            huntName: session.huntName || "Party Hunt",
            huntDate: dateStr,
            huntDay: dayKey,
            huntDuration: duration,
            netProfit: fairShare,
            grossProfit: Number(session.loot ?? 0),
            xpGained: null,
            hourlyRate: calculateHourlyRate(fairShare, duration),
            meta: {
              partyId: session.party.id,
              partyName: session.party.name,
              partySlug: session.party.slug ?? null,
              totalTeamBalance: totalBalance,
              memberCount: parsedSession.players.length || memberCount,
              shareFraction: `1/${parsedSession.players.length || memberCount}`,
              isFairShare: true,
            },
          });
        }
        // The analyser lists who hunted. Not on the list: not their hunt.
        continue;
      }
    }

    // Fallback: manual session without rawSessionData or unparsed
    // Check if character is a member of the party
    const isMember = session.party.members.some(
      (m) => m.characterId === characterId,
    );
    if (isMember) {
      const share = Math.floor(totalBalance / memberCount);
      const duration = Number(session.duration) || 0;

      unifiedEntries.push({
        id: session.id,
        type: "party",
        huntName: session.huntName || "Party Hunt",
        huntDate: dateStr,
        huntDay: dayKey,
        huntDuration: duration,
        netProfit: share,
        grossProfit: Number(session.loot ?? 0),
        xpGained: null,
        hourlyRate: calculateHourlyRate(share, duration),
        meta: {
          partyId: session.party.id,
          partyName: session.party.name,
          partySlug: session.party.slug ?? null,
          totalTeamBalance: totalBalance,
          memberCount,
          shareFraction: `1/${memberCount}`,
          isFairShare: false,
        },
      });
    }
  }

  // Add sold party drops
  for (const drop of drops) {
    if (!drop.sold || drop.currency !== "GOLD") continue;
    const memberCount = Math.max(1, drop.party.members.length);
    const dropValue = Number(drop.value ?? 0);
    const share = Math.floor(dropValue / memberCount);
    const dateStr =
      typeof drop.droppedAt === "string"
        ? drop.droppedAt
        : drop.droppedAt.toISOString();
    const dayKey = toDayKey(dateStr);

    unifiedEntries.push({
      id: `drop-${drop.id}`,
      type: "drop",
      huntName: drop.source
        ? `Drop · ${drop.source}`
        : `Drop · ${drop.itemName}`,
      huntDate: dateStr,
      huntDay: dayKey,
      huntDuration: 0,
      netProfit: share,
      grossProfit: dropValue,
      xpGained: null,
      hourlyRate: 0,
      meta: {
        partyId: drop.party.id,
        partyName: drop.party.name,
        partySlug: drop.party.slug ?? null,
        itemName: drop.itemName,
        itemId: drop.itemId ?? null,
        sold: drop.sold,
        totalValue: dropValue,
        memberCount,
        shareFraction: `1/${memberCount}`,
      },
    });
  }

  return unifiedEntries;
}

export function filterUnifiedEntries(
  entries: UnifiedProfitEntry[],
  options: {
    modality?: ProfitModality;
    context?: string; // "all" or specific partyId or specific respawn name
    month?: string; // "all" or "YYYY-MM"
  } = {},
): UnifiedProfitEntry[] {
  const { modality = "all", context = "all", month = "all" } = options;

  return entries.filter((entry) => {
    // Modality filter
    if (
      modality === "party" &&
      entry.type !== "party" &&
      entry.type !== "drop"
    ) {
      return false;
    }
    if (modality === "solo" && entry.type !== "solo") {
      return false;
    }

    // Month filter
    if (month && month !== "all") {
      const entryMonth = toMonthKey(entry.huntDate);
      if (entryMonth !== month) return false;
    }

    // Context filter
    if (context && context !== "all") {
      if (
        modality === "party" ||
        entry.type === "party" ||
        entry.type === "drop"
      ) {
        if (
          entry.meta.partyId !== context &&
          entry.meta.partyName !== context
        ) {
          return false;
        }
      } else if (modality === "solo" || entry.type === "solo") {
        if (entry.huntName !== context) {
          return false;
        }
      }
    }

    return true;
  });
}

export function groupEntriesByDay(
  entries: UnifiedProfitEntry[],
): UnifiedProfitDay[] {
  const daysMap = new Map<string, UnifiedProfitEntry[]>();

  for (const entry of entries) {
    const key = entry.huntDay || toDayKey(entry.huntDate);
    if (!daysMap.has(key)) {
      daysMap.set(key, []);
    }
    daysMap.get(key)!.push(entry);
  }

  const days: UnifiedProfitDay[] = [];

  for (const [dateKey, dayEntries] of daysMap.entries()) {
    // Sort day entries newest first
    dayEntries.sort(
      (a, b) => new Date(b.huntDate).getTime() - new Date(a.huntDate).getTime(),
    );

    let totalNetProfit = 0;
    let totalDurationMinutes = 0;
    let partyCount = 0;
    let soloCount = 0;
    let dropCount = 0;
    let partyNetProfit = 0;
    let soloNetProfit = 0;

    for (const entry of dayEntries) {
      totalNetProfit += entry.netProfit;
      totalDurationMinutes += entry.huntDuration;
      if (entry.type === "party") {
        partyCount++;
        partyNetProfit += entry.netProfit;
      } else if (entry.type === "solo") {
        soloCount++;
        soloNetProfit += entry.netProfit;
      } else if (entry.type === "drop") {
        dropCount++;
        partyNetProfit += entry.netProfit;
      }
    }

    days.push({
      dateKey,
      dateLabel: formatDayLabel(dateKey),
      totalNetProfit,
      totalDurationMinutes,
      hourlyRate: calculateHourlyRate(totalNetProfit, totalDurationMinutes),
      partyCount,
      soloCount,
      dropCount,
      partyNetProfit,
      soloNetProfit,
      entries: dayEntries,
    });
  }

  // Sort days newest first
  days.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  return days;
}

export function calculateUnifiedSummary(
  entries: UnifiedProfitEntry[],
): UnifiedProfitSummary {
  let totalNetProfit = 0;
  let partyNetProfit = 0;
  let soloNetProfit = 0;
  let grossProfit = 0;
  let preyAndBoostsCost = 0;
  let totalHunts = 0;
  let partyHunts = 0;
  let soloHunts = 0;
  let totalDurationMinutes = 0;

  const activeDays = new Set<string>();
  const partyMap = new Map<
    string,
    {
      partyId: string;
      partyName: string;
      partySlug: string | null;
      netProfit: number;
      huntCount: number;
      dropCount: number;
    }
  >();
  const respawnMap = new Map<
    string,
    { name: string; netProfit: number; huntCount: number }
  >();
  const monthMap = new Map<string, number>();

  let bestHunt: UnifiedProfitEntry | null = null;
  const dayTotals = new Map<string, number>();

  for (const entry of entries) {
    totalNetProfit += entry.netProfit;
    grossProfit += entry.grossProfit;
    totalDurationMinutes += entry.huntDuration;

    const day = entry.huntDay || toDayKey(entry.huntDate);
    if (day) {
      activeDays.add(day);
      dayTotals.set(day, (dayTotals.get(day) ?? 0) + entry.netProfit);
    }

    const month = toMonthKey(entry.huntDate);
    if (month) {
      monthMap.set(month, (monthMap.get(month) ?? 0) + 1);
    }

    if (isHunt(entry) && (!bestHunt || entry.netProfit > bestHunt.netProfit)) {
      bestHunt = entry;
    }

    if (entry.type === "party" || entry.type === "drop") {
      partyNetProfit += entry.netProfit;
      if (entry.type === "party") partyHunts++;

      const pId = entry.meta.partyId || "unknown";
      const pName = entry.meta.partyName || "Party";
      const pSlug = entry.meta.partySlug ?? null;

      if (!partyMap.has(pId)) {
        partyMap.set(pId, {
          partyId: pId,
          partyName: pName,
          partySlug: pSlug,
          netProfit: 0,
          huntCount: 0,
          dropCount: 0,
        });
      }
      const pData = partyMap.get(pId)!;
      pData.netProfit += entry.netProfit;
      if (entry.type === "party") {
        pData.huntCount++;
      } else {
        pData.dropCount++;
      }
    } else if (entry.type === "solo") {
      soloNetProfit += entry.netProfit;
      soloHunts++;
      totalHunts++;

      const costs =
        (entry.meta.preyCardsUsed ?? 0) + (entry.meta.boostsValue ?? 0);
      preyAndBoostsCost += costs;

      const rName = entry.huntName || "Hunt Solo";
      if (!respawnMap.has(rName)) {
        respawnMap.set(rName, { name: rName, netProfit: 0, huntCount: 0 });
      }
      const rData = respawnMap.get(rName)!;
      rData.netProfit += entry.netProfit;
      rData.huntCount++;
    }
  }

  totalHunts = partyHunts + soloHunts;

  // Best day
  let bestDay: { dateKey: string; netProfit: number } | null = null;
  for (const [dateKey, net] of dayTotals.entries()) {
    if (!bestDay || net > bestDay.netProfit) {
      bestDay = { dateKey, netProfit: net };
    }
  }

  // Calculate percentages (only positive contributions)
  const posParty = Math.max(0, partyNetProfit);
  const posSolo = Math.max(0, soloNetProfit);
  const totalPos = posParty + posSolo;

  let partySharePct = 0;
  let soloSharePct = 0;
  if (totalPos > 0) {
    partySharePct = Math.round((posParty / totalPos) * 100);
    soloSharePct = 100 - partySharePct;
  } else if (partyNetProfit !== 0 || soloNetProfit !== 0) {
    partySharePct = partyNetProfit > 0 ? 100 : 0;
    soloSharePct = soloNetProfit > 0 ? 100 : 0;
  }

  // Months available sorted descending
  const availableMonths = Array.from(monthMap.entries())
    .map(([key, count]) => {
      const [year, month] = key.split("-");
      const date = new Date(Number(year), Number(month) - 1, 1);
      const label = date.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
      });
      return { key, label, count };
    })
    .sort((a, b) => b.key.localeCompare(a.key));

  return {
    totalNetProfit,
    partyNetProfit,
    soloNetProfit,
    grossProfit,
    preyAndBoostsCost,
    totalHunts,
    partyHunts,
    soloHunts,
    totalDurationMinutes,
    hourlyRate: calculateHourlyRate(totalNetProfit, totalDurationMinutes),
    partySharePct,
    soloSharePct,
    activeDaysCount: activeDays.size,
    bestDay,
    bestHunt,
    partyBreakdown: Array.from(partyMap.values()).sort(
      (a, b) => b.netProfit - a.netProfit,
    ),
    respawnBreakdown: Array.from(respawnMap.values()).sort(
      (a, b) => b.netProfit - a.netProfit,
    ),
    availableMonths,
  };
}
