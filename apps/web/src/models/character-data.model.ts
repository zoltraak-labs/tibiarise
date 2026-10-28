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

export type AchievementStats = {
  /**
   * Net profit summed from the Profit Manager. Null unless the owner chose to
   * share profit publicly (User.showProfitOnHome).
   */
  profitTotal: number | null;
  /** Hunt sessions logged in parties this character belongs to. */
  partySessions: number;
};

export type CharacterData = {
  character: CharacterInfo;
  /** Closed server-save cycles, newest first. */
  experienceTable: ExperienceTableValue[];
  /** The cycle still open, refreshed by the cron as highscores update. */
  currentCycle?: ExperienceTableValue | null;
  /** `date` is the hunted day, YYYY-MM-DD. */
  bestDayEver: { xp: number; date: string } | null;
  /** Optional: only on page one, and only for public parties. */
  lastPartyHunt?: LastPartyHunt | null;
  /** Inputs for the Caçador de Ouro and Força do Grupo achievements. */
  achievementStats?: AchievementStats;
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
