import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Alert, AlertTitle, AlertDescription } from "../components/Alert";
import { Shield, AlertCircle, CheckCircle } from "lucide-react";

const meta: Meta<typeof Alert> = {
  title: "Components/Alert",
  component: Alert,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "destructive", "success"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Alert>;

export const Default: Story = {
  args: {
    variant: "default",
  },
  render: (args) => (
    <div className="w-[500px]">
      <Alert {...args}>
        <Shield />
        <AlertTitle>Boss Spawn Imminent</AlertTitle>
        <AlertDescription>
          Ferumbras is expected to spawn on Antica within the next 2 hours.
        </AlertDescription>
      </Alert>
    </div>
  ),
};

export const Destructive: Story = {
  args: {
    variant: "destructive",
  },
  render: (args) => (
    <div className="w-[500px]">
      <Alert {...args}>
        <AlertCircle />
        <AlertTitle>Connection Interrupted</AlertTitle>
        <AlertDescription>
          Unable to fetch real-time analytics. Please try again.
        </AlertDescription>
      </Alert>
    </div>
  ),
};

export const Success: Story = {
  args: {
    variant: "success",
  },
  render: (args) => (
    <div className="w-[500px]">
      <Alert {...args}>
        <CheckCircle />
        <AlertTitle>Verification Successful</AlertTitle>
        <AlertDescription>
          Your character has been successfully linked to your profile.
        </AlertDescription>
      </Alert>
    </div>
  ),
};
