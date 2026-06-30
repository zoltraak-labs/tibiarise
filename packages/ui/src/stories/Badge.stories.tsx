import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "../components/Badge";

const meta: Meta<typeof Badge> = {
  title: "Components/Badge",
  component: Badge,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["sage", "terra", "neutral", "ink"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Sage: Story = {
  args: {
    variant: "sage",
    children: "↑ +3 levels",
  },
};

export const Terra: Story = {
  args: {
    variant: "terra",
    children: "↓ −2 rank",
  },
};

export const Neutral: Story = {
  args: {
    variant: "neutral",
    children: "Antica",
  },
};

export const Ink: Story = {
  args: {
    variant: "ink",
    children: "Online",
  },
};
