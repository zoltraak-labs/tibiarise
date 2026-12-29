import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { lookupLiveCharacter } from "@/services/character/lookup-live-character";
import { getCharacterUnifiedProfit } from "@/services/profit/get-unified-profit";
import { findHuntCharacter } from "@/services/profit/hunt-character";
import {
  boostCost,
  needsTibiaCoinPrice,
  netProfitOf,
  ProfitCostTooLargeError,
  preyWildcardCost,
  updateProfitSchema,
} from "@/utils/profit-manager/profit-calculation";
import { getTibiaCoinPrice } from "@/utils/profit-manager/tibia-coin-price";
import { serializeProfitEntry } from "../serialize-profit-entry";

// GET - List all profits for a character (supports unified=true)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  const { characterId } = await params;

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const character = await prisma.character.findUnique({
      where: { id: characterId },
      include: { user: true },
    });

    if (!character || character.user?.email !== session.user.email) {
      return NextResponse.json(
        { error: "Character not found or unauthorized" },
        { status: 403 },
      );
    }

    const isUnified = request.nextUrl.searchParams.get("unified") === "true";
    if (isUnified) {
      const unifiedResult = await getCharacterUnifiedProfit({
        characterId,
        isViewerOwner: true,
      });
      return NextResponse.json(unifiedResult);
    }

    const profits = await prisma.profitEntry.findMany({
      where: {
        character: {
          id: characterId,
        },
      },
      orderBy: {
        huntDate: "desc",
      },
    });

    return NextResponse.json(profits.map(serializeProfitEntry));
  } catch (error) {
    console.error("Error fetching profit entries:", error);
    return NextResponse.json(
      { error: "Failed to fetch profit entries" },
      { status: 500 },
    );
  }
}

// PATCH - Update a profit entry
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  const { characterId: id } = await params;

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingEntry = await prisma.profitEntry.findUnique({
      where: { id },
      include: {
        character: {
          select: {
            id: true,
            name: true,
            vocation: true,
            world: true,
            user: { select: { email: true } },
          },
        },
      },
    });

    if (
      !existingEntry ||
      existingEntry.character.user?.email !== session.user.email
    ) {
      return NextResponse.json(
        { error: "Profit entry not found or unauthorized" },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => undefined);
    const updateData = updateProfitSchema.parse(body);

    const preyWildcards =
      updateData.preyCardsUsed ?? existingEntry.preyWildcards;
    const boostTibiaCoins =
      updateData.boostsValue ?? existingEntry.boostTibiaCoins;

    let tibiaCoinPrice = existingEntry.tibiaCoinValue;
    if (
      tibiaCoinPrice <= BigInt(0) &&
      needsTibiaCoinPrice(updateData.preyCardsUsed, updateData.boostsValue)
    ) {
      const price = await getTibiaCoinPrice(existingEntry.character.world);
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

    const preyCardsUsed =
      preyWildcards === null
        ? existingEntry.preyCardsUsed
        : preyWildcardCost(preyWildcards, tibiaCoinPrice);
    const boostsValue =
      boostTibiaCoins === null
        ? existingEntry.boostsValue
        : boostCost(boostTibiaCoins, tibiaCoinPrice);
    const profit =
      updateData.profit !== undefined
        ? BigInt(updateData.profit)
        : existingEntry.profit;

    // A hunt moved to another day had another level.
    const movedTo =
      updateData.huntDate !== undefined &&
      updateData.huntDate.getTime() !== existingEntry.huntDate.getTime()
        ? updateData.huntDate
        : null;
    const huntCharacter = movedTo
      ? await findHuntCharacter(existingEntry.character, movedTo, {
          db: prisma,
          lookup: lookupLiveCharacter,
        })
      : {};

    const profitEntry = await prisma.profitEntry.update({
      where: { id },
      data: {
        ...(updateData.huntName !== undefined
          ? { huntName: updateData.huntName }
          : {}),
        ...(updateData.huntDate !== undefined
          ? { huntDate: updateData.huntDate }
          : {}),
        ...(updateData.huntDuration !== undefined
          ? { huntDuration: updateData.huntDuration }
          : {}),
        ...(updateData.xpGained !== undefined
          ? {
              xpGained:
                updateData.xpGained === null
                  ? null
                  : BigInt(updateData.xpGained),
            }
          : {}),
        ...huntCharacter,
        profit,
        preyWildcards,
        boostTibiaCoins,
        preyCardsUsed,
        boostsValue,
        tibiaCoinValue: tibiaCoinPrice,
        netProfit: netProfitOf(profit, preyCardsUsed, boostsValue),
      },
    });

    return NextResponse.json(serializeProfitEntry(profitEntry));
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
    console.error("Error updating profit entry:", error);
    return NextResponse.json(
      { error: "Failed to update profit entry" },
      { status: 500 },
    );
  }
}

// DELETE - Remove a profit entry
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  const { characterId: id } = await params;

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingEntry = await prisma.profitEntry.findUnique({
      where: { id },
      include: { character: { include: { user: true } } },
    });

    if (
      !existingEntry ||
      existingEntry.character.user?.email !== session.user.email
    ) {
      return NextResponse.json(
        { error: "Profit entry not found or unauthorized" },
        { status: 403 },
      );
    }

    await prisma.profitEntry.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Profit entry deleted" });
  } catch (error) {
    console.error("Error deleting profit entry:", error);
    return NextResponse.json(
      { error: "Failed to delete profit entry" },
      { status: 500 },
    );
  }
}
