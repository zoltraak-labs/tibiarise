import type { Meta, StoryObj } from "@storybook/react";
import { ACHIEVEMENT_GLYPHS } from "../components/AchievementBadge";
import {
  AchievementCard,
  type AchievementLadderStep,
} from "../components/AchievementCard";

const TIERS = ["novato", "cacador", "veterano", "mestre", "lendario"] as const;
const NAMES = ["Novato", "Caçador", "Veterano", "Mestre", "Lendário"];
const LIMITS = ["top 50%", "top 25%", "top 10%", "top 3%", "top 1%"];
const SHARES = ["62%", "31%", "11%", "3,1%", "0,9%"];

function ladder(reachedUpTo: number): AchievementLadderStep[] {
  return TIERS.map((tier, index) => ({
    tier,
    label: NAMES[index],
    limit: LIMITS[index],
    share: SHARES[index],
    reached: index <= reachedUpTo,
    current: index === reachedUpTo,
  }));
}

const meta: Meta<typeof AchievementCard> = {
  title: "Identity/AchievementCard",
  component: AchievementCard,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div style={{ width: 380 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    name: "Predador",
    glyph: ACHIEVEMENT_GLYPHS.predador,
    tier: "mestre",
    tierLabel: "Mestre",
    badgeLabel: "Predador, Mestre, top 2,1%",
    rule: "Seu maior XP em um único server save, comparado com a sua faixa.",
    value: "146",
    unit: "kk",
    detail: "melhor server save · 28 set · top 2,1%",
    progress: {
      value: 0.62,
      label: "Lendário: entrar no top 1%",
      amount: "~146 mi",
    },
    ladder: ladder(3),
  },
};

export default meta;
type Story = StoryObj<typeof AchievementCard>;

export const Default: Story = {};

export const Locked: Story = {
  args: {
    name: "Elite",
    glyph: ACHIEVEMENT_GLYPHS.elite,
    tier: "none",
    tierLabel: "Bloqueada",
    locked: true,
    badgeLabel: "Elite, bloqueada",
    value: "—",
    unit: undefined,
    lockedText: "Registre mais 6 hunts com XP",
    progress: undefined,
    ladder: ladder(-1),
  },
};

export const Legendary: Story = {
  args: {
    tier: "lendario",
    tierLabel: "Lendário",
    badgeLabel: "Predador, Lendário, top 0,8%",
    progress: undefined,
    ladder: ladder(4),
  },
};
