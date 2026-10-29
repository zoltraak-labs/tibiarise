import { z } from "zod";

/** A Prey Wildcard costs 10 Tibia Coins in the store. */
export const PREY_WILDCARD_TIBIA_COINS = 10;

// ProfitEntry.preyCardsUsed and boostsValue are Int columns holding gold.
const MAX_INT_COLUMN = BigInt(2_147_483_647);

export class ProfitCostTooLargeError extends Error {
  constructor() {
    super("Tibia Coin costs exceed the stored range");
    this.name = "ProfitCostTooLargeError";
  }
}

function toIntColumn(gold: bigint): number {
  if (gold > MAX_INT_COLUMN) throw new ProfitCostTooLargeError();
  return Number(gold);
}

/** Gold cost of the wildcards used, for the preyCardsUsed column. */
export function preyWildcardCost(count: number, tibiaCoinPrice: bigint) {
  return toIntColumn(
    BigInt(count) * BigInt(PREY_WILDCARD_TIBIA_COINS) * tibiaCoinPrice,
  );
}

/** Gold cost of the coins spent on boosts, for the boostsValue column. */
export function boostCost(tibiaCoins: number, tibiaCoinPrice: bigint) {
  return toIntColumn(BigInt(tibiaCoins) * tibiaCoinPrice);
}

/** Real profit: the Session Analyzer balance minus the Tibia Coin costs. */
export function netProfitOf(
  profit: bigint,
  preyCardsUsed: number,
  boostsValue: number,
) {
  return profit - BigInt(preyCardsUsed) - BigInt(boostsValue);
}

export function needsTibiaCoinPrice(
  preyWildcards: number | null | undefined,
  boostTibiaCoins: number | null | undefined,
) {
  return (preyWildcards ?? 0) > 0 || (boostTibiaCoins ?? 0) > 0;
}

/**
 * The stored columns of a profit entry. Create and update both go through
 * this, so netProfit is always the gross balance minus the gold costs.
 */
export function profitEntryAmounts({
  profit,
  preyWildcards,
  boostTibiaCoins,
  tibiaCoinPrice,
}: {
  profit: number | bigint;
  preyWildcards: number;
  boostTibiaCoins: number;
  tibiaCoinPrice: bigint;
}) {
  const preyCardsUsed = preyWildcardCost(preyWildcards, tibiaCoinPrice);
  const boostsValue = boostCost(boostTibiaCoins, tibiaCoinPrice);
  const gross = BigInt(profit);
  return {
    profit: gross,
    preyWildcards,
    boostTibiaCoins,
    preyCardsUsed,
    boostsValue,
    tibiaCoinValue: tibiaCoinPrice,
    netProfit: netProfitOf(gross, preyCardsUsed, boostsValue),
  };
}

/**
 * A hunt date as the Session Analyzer prints it is a calendar day. It is
 * stored at 12:00 UTC so it renders as that same day from UTC-11 to UTC+11,
 * instead of the previous day in the Americas (UTC midnight). Full ISO
 * timestamps are kept as sent.
 */
export const huntDateSchema = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) ||
      z.string().datetime({ offset: true }).safeParse(value).success,
  )
  .transform((value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00.000Z`)
      : new Date(value),
  )
  .refine((date) => !Number.isNaN(date.getTime()));

const gold = z.number().int().safe();
const wildcardCount = z.number().int().min(0).max(1_000);
const tibiaCoinCount = z.number().int().min(0).max(100_000);

/**
 * Body of POST /api/profit-manager. preyCardsUsed and boostsValue are counts
 * here (wildcards, Tibia Coins); the route converts them to gold.
 */
export const createProfitSchema = z.object({
  huntName: z.string().trim().max(255),
  huntDate: huntDateSchema,
  huntDuration: z.number().int().min(0).max(10_080).optional(),
  xpGained: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  profit: gold,
  preyCardsUsed: wildcardCount,
  boostsValue: tibiaCoinCount,
  // Ignored: the price is looked up for the character's world in the
  // database. Still accepted so older clients keep working.
  world: z.string().optional(),
  characterId: z.string().min(1),
});

export const updateProfitSchema = z
  .object({
    huntName: z.string().trim().max(255).optional(),
    huntDate: huntDateSchema.optional(),
    huntDuration: z.number().int().min(0).max(10_080).optional(),
    xpGained: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable()
      .optional(),
    profit: gold.optional(),
    preyCardsUsed: wildcardCount.optional(),
    boostsValue: tibiaCoinCount.optional(),
  })
  .strict();
