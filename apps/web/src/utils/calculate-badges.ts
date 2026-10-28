import type { CharacterData } from "@/models/character-data.model";

export type BadgeId =
  | "sem_intervalo"
  | "presenca"
  | "ascensao"
  | "a_grande_conta"
  | "predador"
  | "cacador_de_ouro"
  | "forca_do_grupo";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";
export type BadgeTier =
  | "none"
  | "novato"
  | "cacador"
  | "veterano"
  | "mestre"
  | "lendario";

export type Badge = {
  id: BadgeId;
  rarity: BadgeRarity;
  tier: BadgeTier;
  current: number;
  threshold: number;
  progress: number;
  unlocked: boolean;
};

/** Party sessions per Força do Grupo tier, shared with the party panel. */
export const FORCA_DO_GRUPO_TIERS = {
  novato: 1,
  cacador: 25,
  veterano: 75,
  mestre: 150,
  lendario: 300,
} as const;

export function calculateBadges(data: CharacterData): Badge[] {
  const table = data.experienceTable || [];

  // Sem Intervalo (Streak) - Epic
  const streakTiers = {
    novato: 7,
    cacador: 30,
    veterano: 90,
    mestre: 180,
    lendario: 365,
  };
  const streakInfo = getTierInfo(
    data.character.streak || 0,
    streakTiers,
    "epic",
    "sem_intervalo",
  );

  // Presença (Total Days) - Common
  const daysValue = data.pagination?.total ?? table.length;
  const daysTiers = {
    novato: 15,
    cacador: 60,
    veterano: 150,
    mestre: 365,
    lendario: 730,
  };
  const daysInfo = getTierInfo(daysValue, daysTiers, "common", "presenca");

  // Ascensão (Levels last 7 days) - Rare
  const last7 = table.slice(0, 7);
  const weeklyLevels =
    last7.length > 1
      ? (last7[0].level ?? 0) - (last7[last7.length - 1].level ?? 0)
      : 0;
  const ascensaoTiers = {
    novato: 1,
    cacador: 2,
    veterano: 3,
    mestre: 5,
    lendario: 10,
  };
  const ascensaoInfo = getTierInfo(
    weeklyLevels,
    ascensaoTiers,
    "rare",
    "ascensao",
  );

  // A Grande Conta (Total accumulated XP) - Legendary
  const totalXP = table.length > 0 ? (table[0].totalExperience ?? 0) : 0;
  const grandAccountTiers = {
    novato: 100_000_000,
    cacador: 1_000_000_000,
    veterano: 10_000_000_000,
    mestre: 50_000_000_000,
    lendario: 100_000_000_000,
  };
  const grandAccountInfo = getTierInfo(
    totalXP,
    grandAccountTiers,
    "legendary",
    "a_grande_conta",
  );

  // Predador (Best day vs month avg ratio) - Epic
  const last30 = table.slice(0, 30);
  const maxXPDay =
    last30.length > 0 ? Math.max(...last30.map((e) => e.experience)) : 0;
  const avgDailyXP =
    last30.reduce((sum, e) => sum + e.experience, 0) / (last30.length || 1);
  const hunterRatio = avgDailyXP > 0 ? maxXPDay / avgDailyXP : 0;
  const hunterTiers = {
    novato: 2,
    cacador: 4,
    veterano: 8,
    mestre: 15,
    lendario: 30,
  };
  const hunterInfo = getTierInfo(hunterRatio, hunterTiers, "epic", "predador");

  const badges = [
    streakInfo,
    daysInfo,
    ascensaoInfo,
    grandAccountInfo,
    hunterInfo,
  ];
  const stats = data.achievementStats;

  // Caçador de Ouro (net profit in the Profit Manager) - Rare.
  // Only when the owner shares profit publicly; otherwise it stays hidden.
  if (stats && stats.profitTotal !== null) {
    badges.push(
      getTierInfo(
        Math.max(0, stats.profitTotal),
        {
          novato: 1_000_000,
          cacador: 10_000_000,
          veterano: 50_000_000,
          mestre: 200_000_000,
          lendario: 1_000_000_000,
        },
        "rare",
        "cacador_de_ouro",
      ),
    );
  }

  // Força do Grupo (hunt sessions in the Party Tracker) - Common
  if (stats) {
    badges.push(
      getTierInfo(
        stats.partySessions,
        FORCA_DO_GRUPO_TIERS,
        "common",
        "forca_do_grupo",
      ),
    );
  }

  // Elite (XP per hour) is left out: hunt logs don't store XP yet.
  return badges;
}

function getTierInfo(
  current: number,
  tiers: {
    novato: number;
    cacador: number;
    veterano: number;
    mestre: number;
    lendario: number;
  },
  rarity: BadgeRarity,
  id: BadgeId,
): Badge {
  let tier: BadgeTier = "none";
  let threshold = tiers.novato;
  let progress = 0;
  let unlocked = false;

  if (current >= tiers.lendario) {
    tier = "lendario";
    threshold = tiers.lendario;
    progress = 1.0;
    unlocked = true;
  } else if (current >= tiers.mestre) {
    tier = "mestre";
    threshold = tiers.lendario;
    progress =
      (current - tiers.mestre) / Math.max(tiers.lendario - tiers.mestre, 1);
    unlocked = true;
  } else if (current >= tiers.veterano) {
    tier = "veterano";
    threshold = tiers.mestre;
    progress =
      (current - tiers.veterano) / Math.max(tiers.mestre - tiers.veterano, 1);
    unlocked = true;
  } else if (current >= tiers.cacador) {
    tier = "cacador";
    threshold = tiers.veterano;
    progress =
      (current - tiers.cacador) / Math.max(tiers.veterano - tiers.cacador, 1);
    unlocked = true;
  } else if (current >= tiers.novato) {
    tier = "novato";
    threshold = tiers.cacador;
    progress =
      (current - tiers.novato) / Math.max(tiers.cacador - tiers.novato, 1);
    unlocked = true;
  } else {
    threshold = tiers.novato;
    progress = tiers.novato > 0 ? current / tiers.novato : 0;
  }

  return {
    id,
    rarity,
    tier,
    current: Math.round(current * 100) / 100,
    threshold,
    progress: Math.max(0, Math.min(1, progress)),
    unlocked,
  };
}
