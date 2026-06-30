import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "../components/Input";

const meta: Meta<typeof Input> = {
  title: "Components/Input",
  component: Input,
  tags: ["autodocs"],
  argTypes: {
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  args: {
    label: "Character name",
    placeholder: "e.g. IronMage",
  },
};

export const FocusedStyle: Story = {
  args: {
    label: "World",
    defaultValue: "Antica",
    autoFocus: true,
  },
};

export const WithError: Story = {
  args: {
    label: "World",
    defaultValue: "Antica",
    error: "That character isn't on record yet. Try searching first.",
  },
};

export const Disabled: Story = {
  args: {
    label: "Character name",
    defaultValue: "IronMage",
    disabled: true,
  },
};
