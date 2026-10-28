import type { Meta, StoryObj } from "@storybook/react";
import { type FrameTier, ProfileFrame } from "../components/ProfileFrame";
import { VocationAvatar } from "../components/VocationAvatar";

const TIERS: { tier: FrameTier; label: string; tag?: string }[] = [
  { tier: "none", label: "Sem conquistas" },
  { tier: "novato", label: "Bronze", tag: "Novato" },
  { tier: "cacador", label: "Prata", tag: "Caçador" },
  { tier: "veterano", label: "Ouro", tag: "Veterano" },
  { tier: "mestre", label: "Safira", tag: "Mestre" },
  { tier: "lendario", label: "Prisma", tag: "Lendário" },
];

const SIZES = [32, 40, 44, 52, 56, 72, 88, 104, 112, 140, 168, 220];

const meta: Meta<typeof ProfileFrame> = {
  title: "Identity/ProfileFrame",
  component: ProfileFrame,
  tags: ["autodocs"],
  args: { tier: "veterano", size: 140, tag: "Veterano" },
  argTypes: {
    tier: {
      control: "select",
      options: TIERS.map((item) => item.tier),
    },
    size: { control: "select", options: SIZES },
  },
  render: (args) => (
    <ProfileFrame {...args} label={`Moldura ${args.tag ?? args.tier}`}>
      <VocationAvatar vocation="Master Sorcerer" size="fill" />
    </ProfileFrame>
  ),
};

export default meta;
type Story = StoryObj<typeof ProfileFrame>;

export const Default: Story = {};

export const AllTiers: Story = {
  render: () => (
    <div className="flex flex-wrap items-end gap-8 rounded-[32px] bg-paper-2 p-7">
      {TIERS.map(({ tier, label, tag }) => (
        <div key={tier} className="flex flex-col items-center gap-3">
          <ProfileFrame
            tier={tier}
            size={112}
            tag={tag}
            label={`Moldura ${label}`}
          >
            <VocationAvatar vocation="Master Sorcerer" size="fill" />
          </ProfileFrame>
          <span className="text-xs text-ink-2">{label}</span>
        </div>
      ))}
    </div>
  ),
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-end gap-6">
      {SIZES.map((size) => (
        <ProfileFrame
          key={size}
          tier="lendario"
          size={size}
          label={`${size}px`}
        >
          <VocationAvatar vocation="Elder Druid" size="fill" />
        </ProfileFrame>
      ))}
    </div>
  ),
};

export const UnknownVocationInitial: Story = {
  render: () => (
    <ProfileFrame tier="mestre" size={140} tag="Mestre">
      <VocationAvatar name="Gui" size="fill" />
    </ProfileFrame>
  ),
};
