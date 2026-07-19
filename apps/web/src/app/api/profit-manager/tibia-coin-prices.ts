import { z } from "zod";

const tibiaCoinPricesSchema = z.object({
  prices: z.array(
    z.object({
      world_name: z.string(),
      sell_average_price: z.number().finite().nonnegative(),
    }),
  ),
});

type PriceFetcher = (
  input: string,
) => Promise<Pick<Response, "json" | "ok" | "status">>;

type ErrorLogger = (message: string, error: unknown) => void;

export async function getTibiaCoinValue(
  world: string,
  fetcher: PriceFetcher = fetch,
  logError: ErrorLogger = console.error,
): Promise<number | null> {
  try {
    const response = await fetcher("https://tibiatrade.gg/api/tibiaCoinPrices");
    if (!response.ok) {
      throw new Error(`Tibia Trade API returned ${response.status}`);
    }

    const data = tibiaCoinPricesSchema.parse(await response.json());
    const worldPrices = data.prices.find(
      (price) => price.world_name.toLowerCase() === world.toLowerCase(),
    );

    return worldPrices?.sell_average_price ?? null;
  } catch (error) {
    logError("Error fetching Tibia Coin values", error);
    return null;
  }
}
