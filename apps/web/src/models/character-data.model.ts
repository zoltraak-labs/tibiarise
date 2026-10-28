export type ExperienceTableValue = {
  date: string;
  experience: number;
  totalExperience: number;
  level: number;
};

export type CharacterData = {
  character: CharacterInfo;
  experienceTable: ExperienceTableValue[];
  bestDayEver: { xp: number; date: string } | null;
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
  };
};

export type CharacterProfileData = CharacterData & {
  indexEligible: boolean;
};
