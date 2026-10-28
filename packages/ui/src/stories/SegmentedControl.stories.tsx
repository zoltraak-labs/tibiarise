import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { SegmentedControl } from "../components/SegmentedControl";

const PERIODS = [
  { value: "7d", label: "7D", ariaLabel: "7 dias" },
  { value: "30d", label: "30D", ariaLabel: "30 dias" },
  { value: "90d", label: "90D", ariaLabel: "90 dias" },
  { value: "1y", label: "1A", ariaLabel: "1 ano" },
] as const;

type Period = (typeof PERIODS)[number]["value"];

function Demo({ tone }: { tone?: "soft" | "surface" }) {
  const [value, setValue] = useState<Period>("30d");
  return (
    <SegmentedControl
      aria-label="Período"
      options={PERIODS}
      value={value}
      onValueChange={setValue}
      tone={tone}
    />
  );
}

const meta: Meta = {
  title: "Inputs/SegmentedControl",
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj;

export const OnSurface: Story = {
  render: () => (
    <div className="rounded-[32px] bg-paper-2 p-6">
      <Demo />
    </div>
  ),
};

export const OnBackground: Story = {
  render: () => <Demo tone="surface" />,
};

export const Tabs: Story = {
  render: function TabsDemo() {
    const [value, setValue] = useState("painel");
    return (
      <SegmentedControl
        aria-label="Seções da party"
        value={value}
        onValueChange={setValue}
        tone="surface"
        options={[
          { value: "painel", label: "Painel" },
          { value: "hunts", label: "Hunts" },
          { value: "drops", label: "Drops raros" },
          { value: "divisao", label: "Divisão" },
          { value: "integrantes", label: "Integrantes" },
        ]}
      />
    );
  },
};
