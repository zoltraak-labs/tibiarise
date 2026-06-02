import { CharacterData } from "@/models/character-data.model";

export type BadgeId =
  | "unstoppable"
  | "dedicated"
  | "speed_leveler"
  | "top_hunter"
  | "peak_hunter"
  | "legendary_hero"
  | "xp_millionaire"
  | "power_gamer";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";
export type BadgeTier = "none" | "bronze" | "silver" | "gold" | "platinum" | "diamond";

export type Badge = {
  id: BadgeId;
  rarity: BadgeRarity;
  tier: BadgeTier;
  current: number;
  threshold: number;
  progress: number;
  unlocked: boolean;
};

export function calculateBadges(data: CharacterData): Badge[] {
  const table = data.experienceTable || [];
  const level = Number(data.character.level || 0);

  // 1. Unstoppable (Streak) - Epic
  const streakValue = data.character.streak || 0;
  const streakTiers = { bronze: 7, silver: 30, gold: 90, platinum: 180, diamond: 365 };
  const streakInfo = getTierInfo(streakValue, streakTiers, "epic", "unstoppable");

  // 2. Dedicated (Tracked Days) - Common
  const daysValue = data.pagination?.total ?? table.length;
  const daysTiers = { bronze: 15, silver: 45, gold: 120, platinum: 300, diamond: 730 };
  const daysInfo = getTierInfo(daysValue, daysTiers, "common", "dedicated");

  // 3. Speed Leveler (Weekly Levels) - Rare
  const last7 = table.slice(0, 7);
  const weeklyLevels =
    last7.length > 1
      ? (last7[0].level ?? 0) - (last7[last7.length - 1].level ?? 0)
      : 0;

  // Dynamic levels threshold depending on character's current level
  let levelGainTiers = { bronze: 5, silver: 10, gold: 20, platinum: 35, diamond: 50 };
  if (level >= 1000) {
    levelGainTiers = { bronze: 1, silver: 2, gold: 3, platinum: 4, diamond: 5 };
  } else if (level >= 600) {
    levelGainTiers = { bronze: 1, silver: 2, gold: 4, platinum: 6, diamond: 10 };
  } else if (level >= 300) {
    levelGainTiers = { bronze: 2, silver: 4, gold: 8, platinum: 12, diamond: 18 };
  } else if (level >= 100) {
    levelGainTiers = { bronze: 3, silver: 6, gold: 12, platinum: 20, diamond: 30 };
  }

  const levelGainInfo = getTierInfo(weeklyLevels, levelGainTiers, "rare", "speed_leveler");

  // 4. Top Hunter (Standout Day vs Month Avg) - Epic
  const last30 = table.slice(0, 30);
  const maxXPDay = last30.length > 0 ? Math.max(...last30.map((e) => e.experience)) : 0;
  const totalMonthXP = last30.reduce((sum, e) => sum + e.experience, 0);
  const avgDailyXP = totalMonthXP / (last30.length || 1);
  const hunterRatio = avgDailyXP > 0 ? maxXPDay / avgDailyXP : 0;
  const hunterTiers = { bronze: 2, silver: 4, gold: 8, platinum: 15, diamond: 30 };
  const hunterInfo = getTierInfo(hunterRatio, hunterTiers, "epic", "top_hunter");

  // 5. Peak Hunter (Max Daily XP Absolute) - Rare
  const peakXPValue = data.bestDayEver?.xp ?? 0;
  const peakXPTiers = { bronze: 5000000, silver: 20000000, gold: 50000000, platinum: 100000000, diamond: 250000000 };
  const peakXPInfo = getTierInfo(peakXPValue, peakXPTiers, "rare", "peak_hunter");

  // 6. Legendary Hero (Character Level Absolute) - Legendary
  const heroTiers = { bronze: 100, silver: 300, gold: 600, platinum: 1000, diamond: 2000 };
  const heroInfo = getTierInfo(level, heroTiers, "legendary", "legendary_hero");

  // 7. XP Millionaire (30d XP Acumulada) - Rare
  const millionaireTiers = { bronze: 25000000, silver: 100000000, gold: 250000000, platinum: 500000000, diamond: 1500000000 };
  const millionaireInfo = getTierInfo(totalMonthXP, millionaireTiers, "rare", "xp_millionaire");

  // 8. Power Gamer (7d XP Acumulada) - Epic
  const totalWeeklyXP = last7.reduce((sum, e) => sum + e.experience, 0);
  const pgTiers = { bronze: 10000000, silver: 40000000, gold: 100000000, platinum: 200000000, diamond: 600000000 };
  const pgInfo = getTierInfo(totalWeeklyXP, pgTiers, "epic", "power_gamer");

  return [
    streakInfo,
    daysInfo,
    levelGainInfo,
    hunterInfo,
    peakXPInfo,
    heroInfo,
    millionaireInfo,
    pgInfo,
  ];
}

function getTierInfo(
  current: number,
  tiers: { bronze: number; silver: number; gold: number; platinum: number; diamond: number },
  rarity: BadgeRarity,
  id: BadgeId
): Badge {
  let tier: BadgeTier = "none";
  let threshold = tiers.bronze;
  let progress = 0;
  let unlocked = false;

  if (current >= tiers.diamond) {
    tier = "diamond";
    threshold = tiers.diamond;
    progress = 1.0;
    unlocked = true;
  } else if (current >= tiers.platinum) {
    tier = "platinum";
    threshold = tiers.diamond;
    const base = tiers.platinum;
    const range = tiers.diamond - tiers.platinum;
    progress = range > 0 ? (current - base) / range : 1.0;
    unlocked = true;
  } else if (current >= tiers.gold) {
    tier = "gold";
    threshold = tiers.platinum;
    const base = tiers.gold;
    const range = tiers.platinum - tiers.gold;
    progress = range > 0 ? (current - base) / range : 1.0;
    unlocked = true;
  } else if (current >= tiers.silver) {
    tier = "silver";
    threshold = tiers.gold;
    const base = tiers.silver;
    const range = tiers.gold - tiers.silver;
    progress = range > 0 ? (current - base) / range : 1.0;
    unlocked = true;
  } else if (current >= tiers.bronze) {
    tier = "bronze";
    threshold = tiers.silver;
    const base = tiers.bronze;
    const range = tiers.silver - tiers.bronze;
    progress = range > 0 ? (current - base) / range : 1.0;
    unlocked = true;
  } else {
    tier = "none";
    threshold = tiers.bronze;
    progress = tiers.bronze > 0 ? current / tiers.bronze : 0;
    unlocked = false;
  }

  // Cap progress between 0 and 1
  progress = Math.max(0, Math.min(1, progress));

  return {
    id,
    rarity,
    tier,
    current: Math.round(current * 100) / 100, // Round ratios to 2 decimals
    threshold,
    progress,
    unlocked,
  };
}
