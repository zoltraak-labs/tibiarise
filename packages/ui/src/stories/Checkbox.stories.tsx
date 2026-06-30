import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Checkbox } from "../components/Checkbox";
import { Label } from "../components/Label";

const meta: Meta<typeof Checkbox> = {
  title: "Components/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Default: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept loot policy</Label>
    </div>
  ),
};
