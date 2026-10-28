import type { Meta, StoryObj } from "@storybook/react";
import { Toggle } from "../components/Toggle";

const meta: Meta<typeof Toggle> = {
  title: "Inputs/Toggle",
  component: Toggle,
  tags: ["autodocs"],
  args: {
    label: "Perfil público",
    description: "Qualquer pessoa pode ver suas conquistas e o diário de XP.",
    defaultChecked: true,
  },
};

export default meta;
type Story = StoryObj<typeof Toggle>;

export const Default: Story = {};

export const List: Story = {
  render: () => (
    <div className="max-w-md divide-y divide-line rounded-[24px] bg-paper-2 px-5 py-2">
      <Toggle label="Descontar supplies" defaultChecked />
      <Toggle label="Incluir o líder na divisão" />
      <Toggle label="Arredondar para 1k" disabled />
    </div>
  ),
};
