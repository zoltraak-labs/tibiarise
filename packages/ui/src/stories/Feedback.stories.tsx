import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { FeedbackBanner, Toast } from "../components/Feedback";

const meta: Meta<typeof FeedbackBanner> = {
  title: "Components/Feedback",
  component: FeedbackBanner,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["success", "error"],
    },
  },
};

export default meta;

export const SuccessBanner: StoryObj<typeof FeedbackBanner> = {
  args: {
    variant: "success",
    children: "New personal record — 1.48M exp/h on Friday.",
  },
};

export const ErrorBanner: StoryObj<typeof FeedbackBanner> = {
  args: {
    variant: "error",
    children: "That character isn't on record yet. Try searching first.",
  },
};

export const ToastNotification: StoryObj<typeof Toast> = {
  render: (args) => <Toast {...args} />,
  args: {
    children: "Character tracked successfully.",
  },
};
