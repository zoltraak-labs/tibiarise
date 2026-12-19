import type { Meta, StoryObj } from "@storybook/react";
import { Logo } from "../components/Logo";

const meta: Meta<typeof Logo> = {
  title: "Brand/Logo",
  component: Logo,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["light", "dark", "ink", "mono", "white", "icon", "editorial"],
    },
    size: {
      control: { type: "number", min: 12, max: 120 },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Logo>;

export const Light: Story = {
  args: {
    variant: "light",
    size: 40,
  },
};

export const Dark: Story = {
  args: {
    variant: "dark",
    size: 40,
  },
  parameters: {
    backgrounds: { default: "ink" },
  },
};

export const IconOnly: Story = {
  args: {
    variant: "icon",
    size: 40,
  },
};

export const Editorial: Story = {
  args: {
    variant: "editorial",
    size: 40,
  },
};

export const White: Story = {
  args: {
    variant: "white",
    size: 40,
  },
  parameters: {
    backgrounds: { default: "ink" },
  },
};
