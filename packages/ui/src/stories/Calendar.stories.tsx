import type { Meta, StoryObj } from "@storybook/react";
import React from "react";
import { Calendar } from "../components/Calendar";

const meta: Meta<typeof Calendar> = {
  title: "Components/Calendar",
  component: Calendar,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Calendar>;

const CalendarExample = () => {
  const [date, setDate] = React.useState<Date | undefined>(new Date());

  return (
    <Calendar
      mode="single"
      selected={date}
      onSelect={setDate}
      className="rounded-md border shadow-xs"
    />
  );
};

export const Default: Story = {
  render: () => <CalendarExample />,
};
