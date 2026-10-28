export type ExperienceTableValue = {
  date: string;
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
  experienceTable: ExperienceTableValue[];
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
