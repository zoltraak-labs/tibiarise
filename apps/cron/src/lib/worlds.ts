import { prisma } from "@tibiarise/database";
import {
  type PvpFamily,
  pvpFamilyOf,
  tibiaDataEndpoint,
} from "@tibiarise/shared";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

interface WorldsResponse {
  worlds: {
    regular_worlds?: { name: string; pvp_type: string }[];
  };
}

/** Stores the PvP type and family of every world from TibiaData /v4/worlds. */
export async function syncWorlds(): Promise<number> {
  const response = await fetch(tibiaDataEndpoint.worlds(TIBIA_DATA_API_URL), {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(`Worlds request failed: ${response.status}`);
  const data = (await response.json()) as WorldsResponse;
  const worlds = data.worlds.regular_worlds ?? [];
  for (const world of worlds) {
    await prisma.world.upsert({
      where: { name: world.name },
      create: {
        name: world.name,
        pvpType: world.pvp_type,
        family: pvpFamilyOf(world.pvp_type),
      },
      update: { pvpType: world.pvp_type, family: pvpFamilyOf(world.pvp_type) },
    });
  }
  return worlds.length;
}

export async function loadWorldFamilies(): Promise<Map<string, PvpFamily>> {
  const rows = await prisma.world.findMany({
    select: { name: true, family: true },
  });
  return new Map(
    rows.map((row) => [row.name, row.family as PvpFamily] as const),
  );
}
