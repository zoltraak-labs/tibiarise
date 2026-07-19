import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getTibiaCoinValue } from "./tibia-coin-prices";

const createProfitSchema = z.object({
  huntName: z.string(),
  huntDate: z.string().transform((val) => new Date(val)),
  huntDuration: z.number().optional(),
  profit: z.number(),
  preyCardsUsed: z.number(),
  boostsValue: z.number(),
  world: z.string(),
  characterId: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      huntName,
      huntDate,
      huntDuration,
      profit,
      preyCardsUsed,
      boostsValue,
      world,
      characterId,
    } = createProfitSchema.parse(body);

    const tibiaCoinValue = await getTibiaCoinValue(world);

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

    const tcValue = tibiaCoinValue ?? 0;
    const totalPrey = preyCardsUsed * (tcValue * 10);
    const totalBoosts = boostsValue * tcValue;

    const profitEntry = await prisma.profitEntry.create({
      data: {
        huntName,
        huntDate,
        profit: BigInt(profit),
        huntDuration,
        preyCardsUsed: totalPrey,
        boostsValue: totalBoosts,
        tibiaCoinValue: BigInt(tcValue),
        netProfit: BigInt(profit - (totalPrey + totalBoosts)),
        character: {
          connect: { id: characterId },
        },
      },
    });

    return NextResponse.json(
      {
        ...profitEntry,
        profit: profitEntry.profit.toString(),
        tibiaCoinValue: profitEntry.tibiaCoinValue.toString(),
        netProfit: profitEntry.netProfit.toString(),
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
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
