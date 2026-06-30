import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
  SelectSeparator,
} from "../components/Select";

const meta: Meta<typeof Select> = {
  title: "Components/Select",
  component: Select,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Select>;

export const Default: Story = {
  render: () => (
    <div className="w-[180px]">
      <Select defaultValue="secura">
        <SelectTrigger>
          <SelectValue placeholder="Select world" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Optional worlds</SelectLabel>
            <SelectItem value="secura">Secura</SelectItem>
            <SelectItem value="antica">Antica</SelectItem>
            <SelectItem value="harmonia">Harmonia</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Hardcore worlds</SelectLabel>
            <SelectItem value="tortura">Tortura</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  ),
};
