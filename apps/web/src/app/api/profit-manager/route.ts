import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { trackServer } from "@/lib/analytics-server";
import { prisma } from "@/lib/db";
import { lookupLiveCharacter } from "@/services/character/lookup-live-character";
import { findHuntCharacter } from "@/services/profit/hunt-character";
import {
  createProfitSchema,
  needsTibiaCoinPrice,
  ProfitCostTooLargeError,
  profitEntryAmounts,
} from "@/utils/profit-manager/profit-calculation";
import { getTibiaCoinPrice } from "@/utils/profit-manager/tibia-coin-price";
import { serializeProfitEntry } from "./serialize-profit-entry";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => undefined);
    const {
      huntName,
      huntDate,
      huntDuration,
      xpGained,
      profit,
      preyCardsUsed,
      boostsValue,
      characterId,
    } = createProfitSchema.parse(body);

    const character = await prisma.character.findUnique({
      where: { id: characterId },
      select: {
        id: true,
        name: true,
        vocation: true,
        world: true,
        user: { select: { id: true, email: true } },
      },
    });

    if (!character || character.user?.email !== session.user.email) {
      return NextResponse.json(
        { error: "Character not found or unauthorized" },
        { status: 403 },
      );
    }

    // The price follows the character's world as stored, never one sent by
    // the client. Without wildcards or boosts no price is needed at all.
    let tibiaCoinPrice = BigInt(0);
    if (needsTibiaCoinPrice(preyCardsUsed, boostsValue)) {
      const price = await getTibiaCoinPrice(character.world);
      if (price === null) {
        return NextResponse.json(
          {
            error: "Tibia Coin price unavailable",
            code: "TIBIA_COIN_PRICE_UNAVAILABLE",
          },
          { status: 503 },
        );
      }
      tibiaCoinPrice = price;
    }

    const amounts = profitEntryAmounts({
      profit,
      preyWildcards: preyCardsUsed,
      boostTibiaCoins: boostsValue,
      tibiaCoinPrice,
    });

    const huntCharacter = await findHuntCharacter(character, huntDate, {
      db: prisma,
      lookup: lookupLiveCharacter,
    });

    const profitEntry = await prisma.profitEntry.create({
      data: {
        huntName,
        huntDate,
        huntDuration,
        xpGained: xpGained === undefined ? null : BigInt(xpGained),
        ...amounts,
        ...huntCharacter,
        character: {
          connect: { id: characterId },
        },
      },
    });

    trackServer(character.user.id, "hunt_logged", {
      surface: "dashboard",
      source: "site",
      context: "solo",
    });
    return NextResponse.json(serializeProfitEntry(profitEntry), {
      status: 201,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof ProfitCostTooLargeError) {
      return NextResponse.json(
        { error: "Invalid request body", code: "COST_TOO_LARGE" },
        { status: 400 },
      );
    }
    console.error("Error creating profit entry:", error);
    return NextResponse.json(
      { error: "Failed to create profit entry" },
      { status: 500 },
    );
  }
}
