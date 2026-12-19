import { useQuery } from "@tanstack/react-query";
import type { BadgeTier } from "@/utils/calculate-badges";

interface UserCharacter {
  id: string;
  name: string;
  world: string;
  level: number;
  vocation: string | null;
  /** Owner-uploaded profile photo, when visible. */
  photoUrl?: string | null;
  /** Highest achievement tier, only when asked for with `withTiers`. */
  frameTier?: BadgeTier;
}

export const getUserCharacters = async (email: string, withTiers = false) => {
  const data = await fetch(
    `/api/user/${email}/characters${withTiers ? "?tiers=1" : ""}`,
  );

  if (!data.ok) {
    throw new Error("Failed to fetch user characters");
  }

  const characters = await data.json();
  return characters;
};

export const useGetUserCharacters = (email: string, withTiers = false) => {
  return useQuery<UserCharacter[]>({
    queryKey: withTiers
      ? ["user", email, "characters", "tiers"]
      : ["user", email, "characters"],
    queryFn: () => getUserCharacters(email, withTiers),
    refetchOnWindowFocus: true,
    enabled: !!email,
    retry: 1,
  });
};
