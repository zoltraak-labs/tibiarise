import type { PrismaClient } from "@tibiarise/database";
import { loadPublicPets, type PublicPet } from "./pet-state";

export interface PackMember {
  character: string;
  vocation: string | null;
  pet: PublicPet;
}

type Db = Pick<
  PrismaClient,
  "party" | "pet" | "character" | "characterAchievement"
>;

/**
 * "A Matilha": the pets of a party's members, in the party's order. A member
 * without a pet, with a hidden pet, or who keeps it off parties is left out.
 */
export async function getPartyPack(
  db: Db,
  where: { id: string } | { slug: string },
): Promise<PackMember[]> {
  const party = await db.party.findFirst({
    where,
    select: {
      members: {
        orderBy: { joinedAt: "asc" },
        select: {
          userId: true,
          character: { select: { name: true, vocation: true } },
        },
      },
    },
  });
  if (!party) return [];
  const pets = await loadPublicPets(
    db,
    party.members.map((member) => member.userId),
    "party",
  );
  return party.members.flatMap((member) => {
    const pet = pets.get(member.userId);
    return pet
      ? [
          {
            character: member.character.name,
            vocation: member.character.vocation,
            pet,
          },
        ]
      : [];
  });
}
