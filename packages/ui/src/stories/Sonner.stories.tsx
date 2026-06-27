import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Toaster } from "../components/Sonner";
import { toast } from "sonner";
import { Button } from "../components/Button";

const meta: Meta<typeof Toaster> = {
  title: "Components/Toaster (Sonner)",
  component: Toaster,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Toaster>;

const ToasterExample = () => {
  return (
    <div className="p-8">
      <Toaster />
      <Button
        onClick={() =>
          toast("Loot Split Completed", {
            description: "All party members have been paid out successfully.",
            action: {
              label: "Undo",
              onClick: () => console.log("Undone"),
            },
          })
        }
      >
        Trigger Toast
      </Button>
    </div>
  );
};

export const Default: Story = {
  render: () => <ToasterExample />,
};
