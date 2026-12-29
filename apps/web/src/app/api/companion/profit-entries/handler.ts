import { extractSessionData } from "@tibiarise/shared";
import { NextResponse } from "next/server";
import { z } from "zod";
import { soloSessionKey } from "@/domains/companion/solo-session-key";
import { trackServer } from "@/lib/analytics-server";
import { findCharacterIdByName } from "@/lib/character-name";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { lookupLiveCharacter } from "@/services/character/lookup-live-character";
import {
  findHuntCharacter,
  type HuntCharacter,
} from "@/services/profit/hunt-character";
import {
  huntDateSchema,
  needsTibiaCoinPrice,
  ProfitCostTooLargeError,
  profitEntryAmounts,
} from "@/utils/profit-manager/profit-calculation";
import { getTibiaCoinPrice } from "@/utils/profit-manager/tibia-coin-price";

// Same bounds as the site's profit form.
const bodySchema = z.object({
  characterName: z.string().trim().min(1).max(64),
  rawSessionData: z.string().min(1).max(100_000),
  huntName: z.string().trim().max(255).nullish(),
  preyWildcards: z.number().int().min(0).max(1_000).default(0),
  boostTibiaCoins: z.number().int().min(0).max(100_000).default(0),
});

type ProfitEntriesDependencies = {
  db: Pick<typeof prisma, "character" | "profitEntry" | "$queryRaw">;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
  tibiaCoinPrice: (world: string) => Promise<bigint | null>;
  huntCharacter: (
    character: { id: string; name: string; vocation: string | null },
    huntDate: Date,
  ) => Promise<HuntCharacter>;
  /** Product analytics: a new entry was saved for this account. */
  onSaved?: (userId: string) => void;
};

/**
 * Saves a solo Hunt Analyser session the player copied to the profit of one
 * of their verified characters. Same amounts as the site's profit form, plus
 * the session key so copying the same analyser again saves nothing new.
 */
export function createProfitEntriesPost({
  db,
  authenticate,
  tibiaCoinPrice,
  huntCharacter,
  onSaved,
}: ProfitEntriesDependencies) {
  return async function POST(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    const session = parsed.success
      ? extractSessionData(parsed.data.rawSessionData)
      : null;
    const sessionKey = parsed.success
      ? soloSessionKey(parsed.data.rawSessionData)
      : null;
    if (!parsed.success || !session || session.party || !sessionKey) {
      return NextResponse.json({ error: "invalidSession" }, { status: 400 });
    }
    const { characterName, preyWildcards, boostTibiaCoins } = parsed.data;

    const characterId = await findCharacterIdByName(db, characterName);
    const character = characterId
      ? await db.character.findFirst({
          where: { id: characterId, userId: device.userId, verified: true },
          select: { id: true, name: true, vocation: true, world: true },
        })
      : null;
    if (!character) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let price = BigInt(0);
    if (needsTibiaCoinPrice(preyWildcards, boostTibiaCoins)) {
      const found = await tibiaCoinPrice(character.world);
      if (found === null) {
        return NextResponse.json(
          { error: "tibiaCoinPriceUnavailable" },
          { status: 503 },
        );
      }
      price = found;
    }

    let amounts: ReturnType<typeof profitEntryAmounts>;
    try {
      amounts = profitEntryAmounts({
        profit: BigInt(session.grossProfit),
        preyWildcards,
        boostTibiaCoins,
        tibiaCoinPrice: price,
      });
    } catch (error) {
      if (error instanceof ProfitCostTooLargeError) {
        return NextResponse.json({ error: "costTooLarge" }, { status: 400 });
      }
      throw error;
    }

    const huntDate = huntDateSchema.parse(session.date);
    const levelAndVocation = await huntCharacter(character, huntDate);

    try {
      const entry = await db.profitEntry.create({
        data: {
          characterId: character.id,
          huntName: parsed.data.huntName || `Hunt ${session.date}`,
          huntDate,
          huntDuration: session.duration,
          xpGained: session.xpGained === null ? null : BigInt(session.xpGained),
          ...amounts,
          ...levelAndVocation,
          sessionKey,
        },
        select: { id: true },
      });
      onSaved?.(device.userId);
      return NextResponse.json(
        { status: "accepted", id: entry.id },
        { status: 201 },
      );
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json({ status: "duplicate" }, { status: 200 });
      }
      throw error;
    }
  };
}

export const POST = createProfitEntriesPost({
  db: prisma,
  authenticate: (request) => authenticateDevice(request, prisma),
  tibiaCoinPrice: getTibiaCoinPrice,
  huntCharacter: (character, huntDate) =>
    findHuntCharacter(character, huntDate, {
      db: prisma,
      lookup: lookupLiveCharacter,
    }),
  onSaved: (userId) =>
    trackServer(userId, "hunt_logged", {
      surface: "companion",
      source: "companion",
      context: "solo",
    }),
});
