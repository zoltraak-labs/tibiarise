import type { NextAchievement, NextStep } from "@tibiarise/shared";
import type { HuntRecord, Place, SelfMetric } from "@/domains/dashboard/hunts";
import type { DayValue } from "@/domains/dashboard/series";
import type { PetState } from "@/domains/pet/pet-state";

export type DashboardCharacter = {
  id: string;
  name: string;
  world: string;
  vocation: string | null;
  level: number;
  avatarUrl: string | null;
  frameTier: string;
  hasPreviousOwnerData: boolean;
};

export type RangeNeighbour = {
  id: string;
  name: string;
  vocation: string | null;
  position: number;
  weeklyXp: number;
  slot: number;
};

export type RangeData = {
  vocation: string | null;
  anyVocation: boolean;
  widened: boolean;
  fromLevel: number;
  toLevel: number;
  insufficient: boolean;
  cohortSize: number;
  position: number | null;
  /** Null in the lower half, where only the position is shown. */
  percentile: number | null;
  previous: { position: number; percentile: number | null } | null;
  weeklyXp: number;
  distribution: number[];
  characterBar: number;
  neighbours: RangeNeighbour[];
  /** Position of each closed week, oldest first. */
  history: { weekStart: string; share: number }[];
};

export type OutsideData = {
  confirmedAt: string;
  /** Read today, failed today, or not read yet today. */
  reading: "today" | "failed" | "pending";
  exactAt: string | null;
  minXp: number;
  maxXp: number;
};

export type PersonalDashboard = {
  now: string;
  today: string;
  characters: DashboardCharacter[];
  character: DashboardCharacter;
  highscore: boolean;
  level: number;
  /** A level held in the last week and since lost. */
  lostLevel: boolean;
  xp: number;
  estimated: boolean;
  outside: OutsideData | null;
  steps: NextStep[];
  /** XP per hour at the player's own pace, null under three hunts. */
  pace: number | null;
  minutesToSave: number;
  achievement: (NextAchievement & { progress: number }) | null;
  goal: {
    level: number;
    own: boolean;
    days: number | null;
    progress: number;
  };
  weekXp: { days: DayValue[]; record: number | null } | null;
  levelDays: DayValue[] | null;
  levelsInMonth: number | null;
  month: {
    days: DayValue[];
    total: number;
    average: number;
    best: { day: string; value: number } | null;
    activeDays: number;
  } | null;
  range: RangeData | "error" | null;
  hunts: {
    /** Every solo hunt ever saved for the character. */
    total: number;
    /** Those of the last 30 days with time and XP, up to 3. */
    paced: number;
    thisWeek: number;
    lastWeek: number;
    places: Place[];
    self: SelfMetric[];
    records: {
      xpPerHour: HuntRecord | null;
      profit: HuntRecord | null;
      minutes: HuntRecord | null;
      levels: { weekStart: string; levels: number } | null;
    };
  };
  profit30: { net: number; hunts: number };
  trackedDays: number;
  achievements: { points: number; titles: number } | null;
  party: { id: string; name: string; net: number; members: number } | null;
  pet: PetState | null;
};
