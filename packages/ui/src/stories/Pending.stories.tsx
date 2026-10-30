import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { LoadingBar } from "../components/LoadingBar";
import { Pending } from "../components/Pending";

const meta: Meta<typeof Pending> = {
  title: "Components/Pending",
  component: Pending,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Pending>;

export const Refetching: Story = {
  render: function Render() {
    const [pending, setPending] = useState(true);
    return (
      <div className="flex max-w-md flex-col gap-4">
        <button
          type="button"
          onClick={() => setPending((value) => !value)}
          className="h-11 self-start rounded-full bg-paper-3 px-5 text-sm text-ink"
        >
          {pending ? "Finish" : "Refetch"}
        </button>
        <Pending pending={pending} label="Loading ranking">
          <div className="rounded-[32px] bg-paper-2 p-6 text-sm text-ink shadow-[var(--shadow)]">
            The previous result stays readable while the next one loads.
          </div>
        </Pending>
      </div>
    );
  },
};

export const Bar: Story = {
  render: () => <LoadingBar label="Loading" className="max-w-md" />,
};
