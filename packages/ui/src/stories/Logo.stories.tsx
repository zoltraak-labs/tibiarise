import type { Meta, StoryObj } from "@storybook/react";
import { Logo } from "../components/Logo";

const meta: Meta<typeof Logo> = {
  title: "Brand/Logo",
  component: Logo,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["light", "dark", "icon"],
    },
    size: {
      control: { type: "number", min: 16, max: 120 },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Logo>;

export const Light: Story = {
  args: {
    variant: "light",
    size: 52,
  },
};

export const Dark: Story = {
  args: {
    variant: "dark",
    size: 52,
  },
  parameters: {
    backgrounds: { default: "ink" },
  },
};

export const IconOnly: Story = {
  args: {
    variant: "icon",
    size: 52,
  },
};
