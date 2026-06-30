import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "../components/Accordion";

const meta: Meta<typeof Accordion> = {
  title: "Components/Accordion",
  component: Accordion,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Accordion>;

export const Default: Story = {
  render: () => (
    <div className="w-[400px]">
      <Accordion type="single" collapsible defaultValue="item-1">
        <AccordionItem value="item-1">
          <AccordionTrigger>How does loot splitting work?</AccordionTrigger>
          <AccordionContent>
            Loot splitting calculates the exact waste and profit of each party member based on their hunt analyzer logs and redistributes the gold.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>Are all worlds supported?</AccordionTrigger>
          <AccordionContent>
            Yes, we track stats and characters across all official Tibia worlds.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
};
