import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../components/Button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/Drawer";

const meta: Meta<typeof Drawer> = {
  title: "Components/Drawer",
  component: Drawer,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Drawer>;

export const Default: Story = {
  render: () => (
    <Drawer>
      <DrawerTrigger asChild>
        <Button>Open Drawer</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Hunt Details</DrawerTitle>
          <DrawerDescription>
            Review the statistics of your last session.
          </DrawerDescription>
        </DrawerHeader>
        <div className="p-4 bg-paper-2 rounded-sm text-ink-2">
          <p>Gold Looted: 540,000 gp</p>
          <p>Supplies Wasted: 120,000 gp</p>
          <p>Total Balance: +420,000 gp</p>
        </div>
        <DrawerFooter>
          <Button variant="accent">Confirm Split</Button>
          <DrawerClose asChild>
            <Button variant="outline">Close</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  ),
};
