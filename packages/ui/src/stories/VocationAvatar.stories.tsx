import type { Meta, StoryObj } from "@storybook/react";
import { VocationAvatar } from "../components/VocationAvatar";

const meta: Meta<typeof VocationAvatar> = {
  title: "Identity/VocationAvatar",
  component: VocationAvatar,
  tags: ["autodocs"],
  args: { vocation: "Master Sorcerer", name: "Gui", size: 72 },
  argTypes: {
    vocation: {
      control: "select",
      options: [
        "Elite Knight",
        "Royal Paladin",
        "Master Sorcerer",
        "Elder Druid",
        "Exalted Monk",
        "None",
      ],
    },
  },
};

export default meta;
type Story = StoryObj<typeof VocationAvatar>;

export const Default: Story = {};

export const AllVocations: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      {[
        "Elite Knight",
        "Royal Paladin",
        "Master Sorcerer",
        "Elder Druid",
        "Exalted Monk",
      ].map((vocation) => (
        <VocationAvatar
          key={vocation}
          vocation={vocation}
          size={72}
          label={vocation}
        />
      ))}
      <VocationAvatar
        vocation="None"
        name="Olifans"
        size={72}
        label="Olifans"
      />
    </div>
  ),
};

export const UnknownVocation: Story = {
  args: { vocation: null, name: "Olifans" },
};

export const CustomPhoto: Story = {
  args: {
    photoUrl:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%236E5A9E'/><stop offset='1' stop-color='%232A1A3A'/></linearGradient></defs><rect width='10' height='10' fill='url(%23g)'/></svg>",
    label: "Foto do jogador",
  },
};
