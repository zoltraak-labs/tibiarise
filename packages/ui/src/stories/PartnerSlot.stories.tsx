import type { Meta, StoryObj } from "@storybook/react";
import { PartnerSlot } from "../components/PartnerSlot";

const meta: Meta<typeof PartnerSlot> = {
  title: "Components/PartnerSlot",
  component: PartnerSlot,
  tags: ["autodocs"],
  args: {
    label: "Parceiro",
    description:
      "Espaço para um serviço útil a jogadores de Tibia. Sem pop-ups e sem rastreamento.",
    action: (
      // biome-ignore lint/a11y/useValidAnchor: story placeholder
      <a href="#" className="underline">
        Seja parceiro
      </a>
    ),
  },
};

export default meta;
type Story = StoryObj<typeof PartnerSlot>;

export const EmptySlot: Story = {};

export const WithPartner: Story = {
  args: {
    variant: "preview",
    name: "[Nome do parceiro]",
    description: "[Mensagem curta e objetiva]",
    logo: (
      <span className="flex size-12 items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-ink-4 text-[11px] text-ink-2">
        logo
      </span>
    ),
    action: (
      <span className="inline-flex h-9 items-center rounded-full bg-paper-2 px-3.5">
        Visitar ↗
      </span>
    ),
  },
};
