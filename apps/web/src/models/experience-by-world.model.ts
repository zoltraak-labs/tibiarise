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

/** Cookie that remembers the last ranking world so /world opens on it. */
export const RANKING_WORLD_COOKIE = "tibiarise-ranking-world";
