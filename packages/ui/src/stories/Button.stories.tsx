import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../components/Button";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "secondary", "accent", "text"],
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg"],
    },
    disabled: {
      control: "boolean",
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {
  args: {
    variant: "primary",
    children: "Track character",
  },
};

export const Secondary: Story = {
  args: {
    variant: "secondary",
    children: "Export data",
  },
};

export const Accent: Story = {
  args: {
    variant: "accent",
    children: "Start tracking",
  },
};

export const TextLink: Story = {
  args: {
    variant: "text",
    children: "View history",
  },
};
