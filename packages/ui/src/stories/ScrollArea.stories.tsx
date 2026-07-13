import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { ScrollArea } from "../components/ScrollArea";

const meta: Meta<typeof ScrollArea> = {
  title: "Components/ScrollArea",
  component: ScrollArea,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ScrollArea>;

const tags = Array.from({ length: 50 }).map(
  (_, i, a) => `v1.2.0-beta.${a.length - i}`,
);

export const Default: Story = {
  render: () => (
    <ScrollArea className="h-72 w-48 rounded-md border border-border-default">
      <div className="p-4">
        <h4 className="mb-4 text-sm font-medium leading-none text-ink">Tags</h4>
        {tags.map((tag) => (
          <React.Fragment key={tag}>
            <div className="text-sm py-2 border-b border-border-default last:border-0 text-ink-2">
              {tag}
            </div>
          </React.Fragment>
        ))}
      </div>
    </ScrollArea>
  ),
};
