import { parseSessionData } from "@/services/loot-split/parse-players-data";
import { validatePartyPlayerMappings } from "./player-mapping";

// Mapping input comes from the client, so callers need to tell an invalid
// payload apart from a genuine failure and answer with a validation error
// instead of a 500.
export class HuntSessionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HuntSessionValidationError";
  }
}

export interface AddHuntSessionInput {
  huntName: string;
  huntDate?: string;
  duration?: number;
  loot: number;
  supplies: number;
  balance: number;
  rawSessionData?: string;
  playerMappings?: Record<string, string>;
}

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
    playerMappings: Record<string, string> | undefined;
  };
}

export async function persistHuntSession(
  create: (args: HuntSessionCreateArgs) => Promise<unknown>,
  partyId: string,
  partyMemberNames: string[],
  input: AddHuntSessionInput,
) {
  let playerMappings: Record<string, string> | undefined;
  if (input.playerMappings) {
    const parsedSession = parseSessionData(input.rawSessionData ?? "");
    if (typeof parsedSession === "string") {
      throw new HuntSessionValidationError(
        "Player mappings require valid session data",
      );
    }
    try {
      playerMappings = validatePartyPlayerMappings(
        parsedSession.players,
        partyMemberNames,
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
      duration: input.duration,
      loot: BigInt(input.loot),
      supplies: BigInt(input.supplies),
      balance: BigInt(input.balance),
      rawSessionData: input.rawSessionData,
      playerMappings,
    },
  });
}
