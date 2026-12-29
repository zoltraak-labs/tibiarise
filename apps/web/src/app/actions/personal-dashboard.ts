"use server";

import { z } from "zod";
import { fitsLevel } from "@/domains/dashboard/estimate";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";

type Result = { ok: true } | { ok: false };

const characterId = z.string().min(1).max(64);
const goalSchema = z.object({
  characterId,
  level: z.number().int().min(2).max(10_000),
});
const xpSchema = z.object({
  characterId,
  xp: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

/** The signed-in owner of a verified character, with its confirmed level. */
async function ownedCharacter(id: string) {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const character = await prisma.character.findFirst({
    where: { id, userId, verified: true },
    select: {
      level: true,
      dailyLevels: {
        orderBy: { observedAt: "desc" },
        take: 1,
        select: { level: true },
      },
    },
  });
  if (!character) return null;
  return { userId, level: character.dailyLevels[0]?.level ?? character.level };
}

async function save(
  id: string,
  userId: string,
  data: { goalLevel?: number; exactXp?: bigint; exactXpAt?: Date },
) {
  const where = { characterId: id };
  // Another owner's numbers are dropped, not merged.
  await prisma.$transaction([
    prisma.characterDashboardSetting.deleteMany({
      where: { ...where, userId: { not: userId } },
    }),
    prisma.characterDashboardSetting.upsert({
      where,
      create: { ...where, userId, ...data },
      update: data,
    }),
  ]);
}

export async function saveGoalAction(input: unknown): Promise<Result> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const owner = await ownedCharacter(parsed.data.characterId);
  if (!owner || parsed.data.level <= owner.level) return { ok: false };
  await save(parsed.data.characterId, owner.userId, {
    goalLevel: parsed.data.level,
  });
  return { ok: true };
}

export async function saveExactXpAction(input: unknown): Promise<Result> {
  const parsed = xpSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const owner = await ownedCharacter(parsed.data.characterId);
  if (!owner || !fitsLevel(parsed.data.xp, owner.level)) return { ok: false };
  await save(parsed.data.characterId, owner.userId, {
    exactXp: BigInt(parsed.data.xp),
    exactXpAt: new Date(),
  });
  return { ok: true };
}
