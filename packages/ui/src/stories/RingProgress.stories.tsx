import type { Meta, StoryObj } from "@storybook/react";
import { RingProgress } from "../components/RingProgress";

const meta: Meta<typeof RingProgress> = {
  title: "Data/RingProgress",
  component: RingProgress,
  tags: ["autodocs"],
  args: {
    value: 0.24,
    size: 136,
    strokeWidth: 10,
    label: "Level 1367, 24% do caminho até o level 1368",
  },
  render: (args) => (
    <RingProgress {...args}>
      <div className="flex flex-col items-center">
        <span className="text-[11px] font-medium tracking-[0.04em] text-ink-2">
          LEVEL
        </span>
        <span
          className="font-display text-[40px] font-semibold leading-none tracking-[-0.02em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          1367
        </span>
        <span className="text-[11px] text-ink-2">24% → 1368</span>
      </div>
    </RingProgress>
  ),
};

export default meta;
type Story = StoryObj<typeof RingProgress>;

export const Default: Story = {};

export const VocationAccent: Story = {
  args: { color: "var(--voc-sorcerer)" },
};
