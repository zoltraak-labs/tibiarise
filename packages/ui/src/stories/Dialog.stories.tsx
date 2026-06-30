import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "../components/Dialog";
import { Button } from "../components/Button";

const meta: Meta<typeof Dialog> = {
  title: "Components/Dialog",
  component: Dialog,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Dialog>;

export const Default: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Open Modal</Button>
      </DialogTrigger>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Verify Character</DialogTitle>
          <DialogDescription>
            Enter the code generated below into your Tibia comment field to verify your ownership of this character.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 font-mono bg-paper-2 p-3 text-center rounded-sm text-ink select-all">
          tibiarise-verify-xyz123abc
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="accent">Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};
