import type { BadgeId, BadgeTier } from "@tibiarise/shared";

export type ExperienceTableValue = {
  /** Observation timestamp. Display `day` instead. */
  date: string;
  /** Server-save key of the snapshot (see @tibiarise/shared server-save). */
  dateKey: string;
  /** The day players hunted, YYYY-MM-DD, independent of the viewer's zone. */
  day: string;
  /** Server-save cycles the gain covers. Above 1 means missing snapshots. */
  spanDays: number;
  /** The cycle is still open, so the gain can still grow. */
  provisional: boolean;
  experience: number;
  totalExperience: number;
  level: number;
};

/** Up to 30 snapshots ending on the last day with XP. Days are YYYY-MM-DD. */
export type LastActivePeriod = {
  from: string;
  to: string;
  xp: number;
  activeDays: number;
};

/** Latest hunt of a public party the character is in. */
export type LastPartyHunt = {
  huntName: string;
  huntDate: string;
  /** Minutes, when the session log carried it. */
  duration: number | null;
  loot: number;
  supplies: number;
  balance: number;
  /** Players in the session log; null when the log could not be read. */
  participants: number | null;
  party: { name: string; slug: string };
};

/** One persisted achievement, as the cron saved it. */
export type PersistedAchievement = {
  id: BadgeId;
  tier: BadgeTier;
  /** Best mark: XP, days, party hunts, gold or XP/h, depending on the badge. */
  bestValue: number;
  bestAt: string | null;
  /** Performance only: 0.021 is the top 2.1%. */
  percentile: number | null;
  cohortSize: number | null;
  /** Where the character stands in the cohort today (may be below the best). */
  currentPercentile: number | null;
  /** Why a performance achievement has no mark yet. */
  lock: "small_cohort" | "need_hunts" | null;
  /** Set when the cohort had to be widened to reach the minimum size. */
  widened: { band: number; anyVocation: boolean } | null;
  /** Hunts still missing for Elite. */
  missing: number | null;
};

export type AchievementData = {
  items: PersistedAchievement[];
  /** Server saves the character has been tracked for. */
  trackedDays: number;
  /** PvP family of the character's world. */
  pvpFamily: "hardcore" | "regular";
  /** The owner keeps profit private: Caçador de Ouro stays out of everything. */
  profitHidden: boolean;
  /** Achievements the verified owner pinned to the profile, in order. */
  featured: BadgeId[];
  /** Frame the owner chose to show, at most what the character earned. Null follows the earned tier. */
  frameChoice?: BadgeTier | null;
};

export type CharacterData = {
  character: CharacterInfo;
  /** Closed server-save cycles, newest first. */
  experienceTable: ExperienceTableValue[];
  /** The cycle still open, refreshed by the cron as highscores update. */
  currentCycle?: ExperienceTableValue | null;
  /** `date` is the hunted day, YYYY-MM-DD. */
  bestDayEver: { xp: number; date: string } | null;
  /** Page one of an inactive character only: its last month with XP. */
  lastActive?: LastActivePeriod | null;
  /** Optional: only on page one, and only for public parties. */
  lastPartyHunt?: LastPartyHunt | null;
  /** Persisted achievements; calculated by the cron after each server save. */
  achievements?: AchievementData;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
};

type CharacterInfo = {
  name: string;
  level: number;
  world: string;
  vocation: string;
  sex: string;
  isVerified: boolean;
  verifiedAt: string | null;
  streak: number;
  guild: {
    name: string;
    rank: string;
  };
  images?: {
    avatarUrl: string | null;
    bannerUrl: string | null;
    /** Row ids, used to report an image. */
    avatarId?: string | null;
    bannerId?: string | null;
  };
};

export type CharacterProfileData = CharacterData & {
  indexEligible: boolean;
};
