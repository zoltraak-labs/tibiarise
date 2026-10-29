import type { Meta, StoryObj } from "@storybook/react";
import { FrameLadder } from "../components/FrameLadder";

const meta: Meta<typeof FrameLadder> = {
  title: "Identity/FrameLadder",
  component: FrameLadder,
  tags: ["autodocs"],
  args: {
    current: "veterano",
    frames: [
      {
        tier: "none",
        name: "Sem moldura",
        requirement: "Nenhuma conquista",
        share: "20%",
      },
      {
        tier: "novato",
        name: "Bronze",
        requirement: "1 conquista no Novato",
        share: "40%",
      },
      {
        tier: "cacador",
        name: "Prata",
        requirement: "3 conquistas no Caçador",
        share: "25%",
      },
      {
        tier: "veterano",
        name: "Ouro",
        requirement: "3 conquistas no Veterano",
        share: "10%",
      },
      {
        tier: "mestre",
        name: "Safira",
        requirement: "3 conquistas no Mestre",
        share: "2,8%",
      },
      {
        tier: "lendario",
        name: "Prisma",
        requirement: "3 lendárias, uma de Desempenho",
        share: "0,4%",
      },
    ],
  },
};

export default meta;
type Story = StoryObj<typeof FrameLadder>;

export const Default: Story = {};
