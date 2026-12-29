import type { Meta, StoryObj } from "@storybook/react";
import { KpiCard } from "../components/KpiCard";

const meta: Meta<typeof KpiCard> = {
  title: "Data/KpiCard",
  component: KpiCard,
  tags: ["autodocs"],
  args: {
    label: "XP em 30 dias",
    value: "1.091",
    unit: "kk",
    detail: "1.091.449.230",
    chip: "+12 lvls",
    chipTone: "accent",
  },
};

export default meta;
type Story = StoryObj<typeof KpiCard>;

export const Default: Story = {};

export const Empty: Story = {
  args: { label: "Profit no mês", value: "—" },
};

export const Row: Story = {
  render: () => (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
      <KpiCard
        label="XP em 30 dias"
        value="1.091"
        unit="kk"
        detail="1.091.449.230"
        chip="+12 lvls"
        chipTone="accent"
      />
      <KpiCard
        label="Média por dia"
        value="36,4"
        unit="kk"
        detail="36.381.641"
        chip="30d"
      />
      <KpiCard
        label="Melhor dia"
        value="110,2"
        unit="kk"
        detail="28 set 2026"
        chip="topo"
      />
      <KpiCard
        label="Dias ativos"
        value="16"
        unit="/ 30"
        detail="53% do mês"
        chip="1 seguido"
      />
    </div>
  ),
};
