import { z } from "zod";

const pricesSchema = z.object({
  prices: z.array(
    z.object({
      world_name: z.string(),
      sell_average_price: z.number(),
    }),
  ),
});

/**
 * Average Tibia Coin sell price on a world, in gold, from TibiaTrade. Null
 * when the service is down, answers with something unexpected, or has no
 * price for the world: callers must not treat that as a price of 0.
 */
export async function getTibiaCoinPrice(world: string): Promise<bigint | null> {
  try {
    const response = await fetch("https://tibiatrade.gg/api/tibiaCoinPrices", {
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return null;

    const parsed = pricesSchema.safeParse(await response.json());
    if (!parsed.success) return null;

    const worldPrice = parsed.data.prices.find(
      (price) => price.world_name.toLowerCase() === world.toLowerCase(),
    );
    const price = Math.round(worldPrice?.sell_average_price ?? 0);
    return price > 0 ? BigInt(price) : null;
  } catch (error) {
    console.error("Error fetching Tibia Coin values:", error);
    return null;
  }
}
