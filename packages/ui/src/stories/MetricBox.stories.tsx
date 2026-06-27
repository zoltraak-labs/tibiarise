import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { MetricBox } from "../components/MetricBox";

const meta: Meta<typeof MetricBox> = {
  title: "Components/MetricBox",
  component: MetricBox,
  tags: ["autodocs"],
  argTypes: {
    deltaType: {
      control: "select",
      options: ["up", "down", "neutral"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof MetricBox>;

export const Level: Story = {
  args: {
    label: "Current level",
    value: (
      <>
        <strong>842</strong>
      </>
    ),
    delta: "+3 this week",
    deltaType: "up",
  },
};

export const ExpPerHour: Story = {
  args: {
    label: "Exp / hour",
    value: (
      <>
        1.<strong>48</strong>M
      </>
    ),
    delta: "+12% vs avg",
    deltaType: "up",
  },
};

export const ServerRank: Story = {
  args: {
    label: "Server rank",
    value: (
      <>
        #<strong>14</strong>
      </>
    ),
    delta: "−2 positions",
    deltaType: "down",
  },
};
