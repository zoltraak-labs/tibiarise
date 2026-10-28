import type { Meta, StoryObj } from "@storybook/react";
import { ProgressBar } from "../components/ProgressBar";

const meta: Meta<typeof ProgressBar> = {
  title: "Data/ProgressBar",
  component: ProgressBar,
  tags: ["autodocs"],
  args: { value: 0.08, label: "Faltam 33 levels" },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ProgressBar>;

export const Default: Story = {};

export const Segmented: Story = {
  args: { value: 1 / 7, segments: 7, label: "1 de 7 dias seguidos" },
};

export const Gold: Story = {
  args: { value: 0.62, color: "#F2B544", label: "62% até Mestre" },
};
