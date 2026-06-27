import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../components/Card";
import { Button } from "../components/Button";

const meta: Meta<typeof Card> = {
  title: "Components/Card",
  component: Card,
  tags: ["autodocs"],
  argTypes: {
    background: {
      control: "select",
      options: ["white", "paper", "paper2"],
    },
    radius: {
      control: "select",
      options: ["sm", "md", "lg", "xl"],
    },
    padding: {
      control: "select",
      options: ["none", "sm", "md", "lg"],
    },
  },
};

export default meta;

export const PremiumCard: StoryObj<typeof Card> = {
  render: (args) => (
    <div className="max-w-[400px]">
      <Card {...args}>
        <CardHeader>
          <CardTitle>Rising stars — yesterday</CardTitle>
          <CardDescription>
            Characters with the highest experience gains on your server.
          </CardDescription>
        </CardHeader>
        <CardContent>
          This is the body content of the card, styled in DM Sans with
          comfortable line height and warm neutrals.
        </CardContent>
        <CardFooter>
          <Button variant="secondary" size="sm">
            Export data
          </Button>
          <Button variant="accent" size="sm">
            View details
          </Button>
        </CardFooter>
      </Card>
    </div>
  ),
  args: {
    background: "paper2",
    radius: "lg",
    padding: "lg",
  },
};
