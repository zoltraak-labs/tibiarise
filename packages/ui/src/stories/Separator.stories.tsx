import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Separator } from "../components/Separator";

const meta: Meta<typeof Separator> = {
  title: "Components/Separator",
  component: Separator,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Separator>;

export const Default: Story = {
  render: () => (
    <div className="w-[300px]">
      <div className="space-y-1">
        <h4 className="text-sm font-medium leading-none text-ink">TibiaRise App</h4>
        <p className="text-xs text-ink-3">
          An open-source companion dashboard for Tibia.
        </p>
      </div>
      <Separator className="my-4" />
      <div className="flex h-5 items-center space-x-4 text-sm text-ink-2">
        <div>Analytics</div>
        <Separator orientation="vertical" />
        <div>Calculator</div>
        <Separator orientation="vertical" />
        <div>Party</div>
      </div>
    </div>
  ),
};
