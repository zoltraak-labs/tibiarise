import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Chip } from "../components/Chip";

const meta: Meta<typeof Chip> = {
  title: "Components/Chip",
  component: Chip,
  tags: ["autodocs"],
  args: { children: "Master Sorcerer", tone: "soft", size: "md" },
  argTypes: {
    tone: {
      control: "select",
      options: [
        "soft",
        "surface",
        "accent",
        "brand",
        "gold",
        "danger",
        "muted",
      ],
    },
    size: { control: "select", options: ["sm", "md"] },
  },
};

export default meta;
type Story = StoryObj<typeof Chip>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Chip>Descubra</Chip>
      <Chip tone="gold" size="sm">
        Veterano da Presença
      </Chip>
      <Chip tone="brand" size="sm">
        Upou ontem · 1366 → 1367
      </Chip>
      <Chip tone="muted" size="sm">
        30d
      </Chip>
      <Chip tone="danger" size="sm">
        paga
      </Chip>
      <Chip dot="#B57CFF">Sorcerer</Chip>
    </div>
  ),
};

export const FilterChips: Story = {
  render: function FilterDemo() {
    const options = [
      ["Knight", "#7FA7D9"],
      ["Paladin", "#F2B544"],
      ["Sorcerer", "#B57CFF"],
      ["Druid", "#4FD18B"],
      ["Monk", "#FF8A4C"],
    ] as const;
    const [selected, setSelected] = useState<string[]>(["Sorcerer"]);
    return (
      <div className="flex flex-wrap gap-2">
        {options.map(([name, color]) => (
          <Chip
            key={name}
            dot={color}
            selected={selected.includes(name)}
            onClick={() =>
              setSelected((current) =>
                current.includes(name)
                  ? current.filter((item) => item !== name)
                  : [...current, name],
              )
            }
          >
            {name}
          </Chip>
        ))}
      </div>
    );
  },
};
