export enum ByWorldFilter {
  DAY = "daily",
  WEEK = "weekly",
  MONTH = "monthly",
}

export type PlayerExperienceByWorld = {
  characterId: string;
  characterName: string;
  level: number;
  world: string;
  vocation: string;
  experienceGained: number;
  experiencePerHour: number;
  percentageGain: number;
  /** Owner-uploaded profile photo, when the character has a visible one. */
  photoUrl?: string | null;
};

export type ExperienceByWorld = {
  world: string;
  period: {
    type: ByWorldFilter;
    startDate: string;
    endDate: string;
  };
  topGainers: PlayerExperienceByWorld[];
  updatedAt: string | null;
};

/** World value of the ranking across every world, in the URL and the API. */
export const ALL_WORLDS = "all";

/** Cookie that remembers the last ranking world so /world opens on it. */
export const RANKING_WORLD_COOKIE = "tibiarise-ranking-world";
