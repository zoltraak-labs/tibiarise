import type { Meta, StoryObj } from "@storybook/react";
import { StreakDots } from "../components/StreakDots";

const ACTIVE = [1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1];
const days = ACTIVE.map((active, index) => ({
  date: new Date(Date.UTC(2026, 9, 13 + index)),
  active: active === 1,
}));

const meta: Meta<typeof StreakDots> = {
  title: "Data/StreakDots",
  component: StreakDots,
  tags: ["autodocs"],
  args: {
    days,
    locale: "pt-BR",
    timeZone: "UTC",
    "aria-label": "Últimos 14 dias",
  },
  argTypes: { locale: { control: "select", options: ["pt-BR", "en", "es"] } },
  decorators: [
    (Story) => (
      <div className="max-w-xs rounded-[32px] bg-paper-2 p-6">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof StreakDots>;

export const Default: Story = {};
