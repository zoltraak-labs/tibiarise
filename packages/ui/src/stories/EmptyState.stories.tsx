import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";

const meta: Meta<typeof EmptyState> = {
  title: "Components/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  args: {
    title: "Nenhuma hunt registrada ainda",
    description: "O Profit Manager lê o Session Analyzer do cliente.",
    steps: [
      "No Tibia, abra o Session Analyzer e clique em Copy to clipboard.",
      "Cole o texto no campo ao lado.",
      "Salve e ganhe o primeiro tier de Caçador de Ouro.",
    ],
    action: <Button>Colar Session Analyzer</Button>,
  },
};

export default meta;
type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {};

export const ActionOnly: Story = {
  args: {
    title: "Você ainda não tem parties",
    description: "Crie uma party para dividir loot com quem caça com você.",
    steps: undefined,
    action: <Button>Criar party</Button>,
    secondaryAction: <Button variant="secondary">Entrar com convite</Button>,
  },
};
