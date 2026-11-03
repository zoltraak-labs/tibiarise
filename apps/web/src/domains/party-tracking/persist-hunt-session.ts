import { z } from "zod";
import { parseSessionData } from "@/services/loot-split/parse-players-data";
import { summarizeHuntSession } from "./hunt-session-summary";
import {
  type PartyRosterMember,
  type StoredPlayerMappings,
  validatePartyPlayerMappings,
} from "./player-mapping";

// Hunt session input comes from the client, so callers need to tell an
// invalid payload apart from a genuine failure and answer with a validation
// error instead of a 500.
export class HuntSessionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HuntSessionValidationError";
  }
}

const goldAmount = z.number().int().nonnegative().safe();

export const addHuntSessionSchema = z
  .object({
    huntName: z.string().trim().min(1).max(255),
    huntDate: z.string().datetime({ offset: true }).optional(),
    // One week, in minutes.
    duration: z.number().int().min(0).max(10_080).optional(),
    // Only used for a session without a log. With rawSessionData the totals
    // always come from the log.
    loot: goldAmount.optional(),
    supplies: goldAmount.optional(),
    rawSessionData: z.string().max(100_000).optional(),
    playerMappings: z.record(z.string(), z.string()).optional(),
  })
  .strict();

export type AddHuntSessionInput = z.input<typeof addHuntSessionSchema>;

interface HuntSessionCreateArgs {
  data: {
    partyId: string;
    huntName: string;
    huntDate: Date;
    duration: number | undefined;
    loot: bigint;
    supplies: bigint;
    balance: bigint;
    rawSessionData: string | undefined;
    playerMappings: StoredPlayerMappings | undefined;
    sessionKey?: string;
  };
}

export async function persistHuntSession<T = unknown>(
  create: (args: HuntSessionCreateArgs) => Promise<T>,
  partyId: string,
  partyMembers: Array<string | PartyRosterMember>,
  rawInput: unknown,
  /** Set by the companion app so one copied session is saved once. */
  options: { sessionKey?: string } = {},
): Promise<T> {
  const parsedInput = addHuntSessionSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    throw new HuntSessionValidationError("Invalid hunt session input");
  }
  const input = parsedInput.data;
  const rawSessionData = input.rawSessionData?.trim() || undefined;

  let loot: number;
  let supplies: number;
  let balance: number;
  let duration = input.duration;

  if (rawSessionData) {
    const summary = summarizeHuntSession(rawSessionData);
    if (!summary) {
      throw new HuntSessionValidationError("Invalid session data");
    }
    ({ loot, supplies, balance } = summary);
    duration ??= summary.durationMinutes;
  } else {
    loot = input.loot ?? 0;
    supplies = input.supplies ?? 0;
    balance = loot - supplies;
  }

  let playerMappings: StoredPlayerMappings | undefined;
  if (input.playerMappings && Object.keys(input.playerMappings).length > 0) {
    const parsedSession = parseSessionData(rawSessionData ?? "");
    if (typeof parsedSession === "string") {
      throw new HuntSessionValidationError(
        "Player mappings require valid session data",
      );
    }
    try {
      playerMappings = validatePartyPlayerMappings(
        parsedSession.players,
        partyMembers,
        input.playerMappings,
      );
    } catch (error) {
      throw new HuntSessionValidationError(
        error instanceof Error ? error.message : "Invalid player mappings",
      );
    }
  }

  return create({
    data: {
      partyId,
      huntName: input.huntName,
      huntDate: input.huntDate ? new Date(input.huntDate) : new Date(),
      duration,
      loot: BigInt(loot),
      supplies: BigInt(supplies),
      balance: BigInt(balance),
      rawSessionData,
      playerMappings,
      ...(options.sessionKey ? { sessionKey: options.sessionKey } : {}),
    },
  });
}
