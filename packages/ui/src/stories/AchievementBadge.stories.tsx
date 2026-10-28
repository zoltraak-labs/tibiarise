import type { Meta, StoryObj } from "@storybook/react";
import {
  ACHIEVEMENT_KEYS,
  AchievementBadge,
  type AchievementTier,
} from "../components/AchievementBadge";

const TIERS: { tier: AchievementTier; label: string }[] = [
  { tier: "novato", label: "Novato" },
  { tier: "cacador", label: "Caçador" },
  { tier: "veterano", label: "Veterano" },
  { tier: "mestre", label: "Mestre" },
  { tier: "lendario", label: "Lendário" },
];

const NAMES: Record<(typeof ACHIEVEMENT_KEYS)[number], string> = {
  intervalo: "Sem intervalo",
  presenca: "Presença",
  ascensao: "Ascensão",
  conta: "A grande conta",
  predador: "Predador",
  elite: "Elite",
  ouro: "Caçador de Ouro",
  grupo: "Força do Grupo",
};

const meta: Meta<typeof AchievementBadge> = {
  title: "Identity/AchievementBadge",
  component: AchievementBadge,
  tags: ["autodocs"],
  args: {
    glyph: "presenca",
    tier: "veterano",
    size: 120,
    label: "Presença, Veterano",
  },
  argTypes: {
    glyph: { control: "select", options: [...ACHIEVEMENT_KEYS] },
    tier: {
      control: "select",
      options: ["none", ...TIERS.map((item) => item.tier)],
    },
  },
};

export default meta;
type Story = StoryObj<typeof AchievementBadge>;

export const Default: Story = {};

export const Locked: Story = {
  args: { glyph: "intervalo", locked: true, label: "Sem intervalo, bloqueada" },
};

export const Legendary: Story = {
  args: { glyph: "elite", tier: "lendario", label: "Elite, Lendário" },
};

export const Matrix: Story = {
  render: () => (
    <div className="rounded-[32px] bg-paper-2 p-6">
      {ACHIEVEMENT_KEYS.map((key) => (
        <div
          key={key}
          className="grid grid-cols-[180px_repeat(6,minmax(0,1fr))] items-center gap-2 py-2"
        >
          <span className="text-sm font-semibold text-ink">{NAMES[key]}</span>
          {TIERS.map(({ tier, label }) => (
            <AchievementBadge
              key={tier}
              glyph={key}
              tier={tier}
              size={52}
              label={`${NAMES[key]}, ${label}`}
            />
          ))}
          <AchievementBadge
            glyph={key}
            tier="none"
            locked
            size={52}
            label={`${NAMES[key]}, bloqueada`}
          />
        </div>
      ))}
    </div>
  ),
};
