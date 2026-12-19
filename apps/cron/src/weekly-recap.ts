import { prisma } from "@tibiarise/database";
import {
  addDays,
  asRecapLocale,
  bestDayOf,
  closedSnapshotDateKey,
  levelProgress,
  type PetSpecies,
  petSprite,
  renderWeeklyRecapEmail,
  serverSaveAt,
  stageFor,
  type WeeklyRecapEmail,
  type WeeklyRecapStats,
} from "@tibiarise/shared";
import type { JobResult } from "./lib/runner";
import { isRiselingsEnabled } from "./pet-feed";

const SITE_URL = process.env.SITE_URL ?? "https://tibiarise.app";
const DEFAULT_NAMES: Record<PetSpecies, string> = {
  brie: "Brie",
  pipo: "Pipo",
  brasa: "Brasa",
  musgo: "Musgo",
  bo: "Bô",
};
const CYCLES = 7;

type RecapDb = Pick<
  typeof prisma,
  | "pet"
  | "petFeed"
  | "character"
  | "characterEvent"
  | "characterAchievement"
  | "dailyExperience"
>;

export type SendRecap = (to: string, mail: WeeklyRecapEmail) => Promise<void>;

export interface WeeklyRecapOptions {
  now?: Date;
  db?: RecapDb;
  send?: SendRecap;
}

/** Sends through Resend. Without a key (local development) it only logs. */
export const sendWithResend: SendRecap = async (to, mail) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.info(`[weekly-recap] ${to}: ${mail.subject}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM ?? "TibiaRise <no-reply@tibiarise.app>",
      to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}`);
};

function toDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/**
 * Sends the weekly recap, narrated by the pet, to every account that turned
 * it on: a hatched pet that is not hidden. One e-mail per closed cycle at
 * most (`weeklyRecapSentCycle`), so a rerun never sends twice. A failed
 * send is retried on the next run and never blocks the others.
 */
export async function runWeeklyRecap(
  options: WeeklyRecapOptions = {},
): Promise<JobResult> {
  if (!isRiselingsEnabled()) return { success: true, skipped: true };
  const db = options.db ?? prisma;
  const send = options.send ?? sendWithResend;
  const now = options.now ?? new Date();
  const closed = closedSnapshotDateKey(now);
  const from = addDays(closed, -(CYCLES - 1));

  const pets = await db.pet.findMany({
    where: {
      weeklyRecap: true,
      hidden: false,
      hatchedAt: { not: null },
      OR: [
        { weeklyRecapSentCycle: null },
        { weeklyRecapSentCycle: { lt: toDate(closed) } },
      ],
    },
    select: {
      id: true,
      userId: true,
      species: true,
      name: true,
      sparks: true,
      weeklyRecapLocale: true,
      user: { select: { email: true } },
    },
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const pet of pets) {
    try {
      const main = await db.character.findFirst({
        where: { userId: pet.userId, verified: true },
        orderBy: { experience: "desc" },
        select: { id: true, name: true },
      });
      if (!main) {
        skipped += 1;
        continue;
      }
      const [rows, feeds, bosses, legendary] = await Promise.all([
        db.dailyExperience.findMany({
          where: {
            characterId: main.id,
            dateKey: { gte: addDays(closed, -CYCLES), lte: closed },
          },
          orderBy: { dateKey: "asc" },
          select: { dateKey: true, level: true, xpGained: true },
        }),
        db.petFeed.aggregate({
          where: { petId: pet.id, cycleDate: { gte: toDate(from) } },
          _sum: { sparks: true },
        }),
        db.characterEvent.count({
          where: {
            type: "BOSS_DEFEATED",
            backfill: false,
            occurredAt: { gte: serverSaveAt(addDays(from, -1)) },
            character: { userId: pet.userId, verified: true },
          },
        }),
        db.characterAchievement.count({
          where: { tier: "lendario", character: { userId: pet.userId } },
        }),
      ]);

      const inWeek = rows.filter((row) => (row.dateKey ?? "") >= from);
      const stats: WeeklyRecapStats = {
        levelFrom: rows[0]?.level ?? null,
        levelTo: rows.at(-1)?.level ?? null,
        bosses,
        sparks: feeds._sum.sparks ?? 0,
        bestDay: bestDayOf(
          inWeek.map((row) => ({
            dateKey: row.dateKey as string,
            xpGained: Number(row.xpGained),
          })),
        ),
      };
      const petLevel = levelProgress(pet.sparks).level;
      const { stage, aura } = stageFor(petLevel, legendary > 0, true);
      const key = petSprite({
        species: pet.species,
        stage,
        aura,
        mood: bosses > 0 ? "trofeu" : "normal",
      }).key;
      const locale = asRecapLocale(pet.weeklyRecapLocale);
      const mail = renderWeeklyRecapEmail({
        locale,
        character: main.name,
        petName: pet.name ?? DEFAULT_NAMES[pet.species],
        petLevel,
        stats,
        from,
        to: closed,
        petImageUrl: `${SITE_URL}/api/og/pet-frame/${key}`,
        petUrl: `${SITE_URL}/${locale}/dashboard/pet`,
        settingsUrl: `${SITE_URL}/${locale}/dashboard/settings#settings-pet`,
      });
      await send(pet.user.email, mail);
      await db.pet.update({
        where: { id: pet.id },
        data: { weeklyRecapSentCycle: toDate(closed) },
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      console.error(`Weekly recap failed for pet ${pet.id}`, error);
    }
  }

  return {
    success: failed === 0,
    stats: {},
    candidates: pets.length,
    sent,
    skipped,
    failed,
  };
}
