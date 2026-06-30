import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Switch } from "../components/Switch";

const meta: Meta<typeof Switch> = {
  title: "Components/Switch",
  component: Switch,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Default: Story = {
  args: {
    label: "Show inactive members",
  },
};
