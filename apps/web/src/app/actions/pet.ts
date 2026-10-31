"use server";

import { auth } from "@/auth";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import {
  createPetActions,
  type PetActionResult,
} from "@/domains/pet/pet-actions";
import { prisma } from "@/lib/db";

const actions = createPetActions({
  db: prisma,
  getEmail: async () => (await auth())?.user?.email ?? null,
  now: () => new Date(),
  enabled: isRiselingsEnabled,
});

export async function choosePetAction(
  species: string,
  name?: string,
): Promise<PetActionResult> {
  return actions.choose(species, name);
}

export async function updatePetAction(
  preferences: unknown,
): Promise<PetActionResult> {
  return actions.update(preferences);
}

export async function markPetMealSeenAction(
  cycleDate: string,
): Promise<PetActionResult> {
  return actions.markMealSeen(cycleDate);
}

export async function markPetStageSeenAction(
  stageKey: string,
): Promise<PetActionResult> {
  return actions.markStageSeen(stageKey);
}

export async function markPetVisitAction(): Promise<PetActionResult> {
  return actions.markVisit();
}
