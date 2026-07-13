import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../components/Button";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "destructive",
        "outline",
        "secondary",
        "ghost",
        "link",
        "accent",
      ],
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg", "icon"],
    },
    disabled: {
      control: "boolean",
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Default: Story = {
  args: {
    variant: "default",
    children: "Track character",
  },
};

export const Outline: Story = {
  args: {
    variant: "outline",
    children: "Export data",
  },
};

export const Accent: Story = {
  args: {
    variant: "accent",
    children: "Start tracking",
  },
};

export const Link: Story = {
  args: {
    variant: "link",
    children: "View history",
  },
};
