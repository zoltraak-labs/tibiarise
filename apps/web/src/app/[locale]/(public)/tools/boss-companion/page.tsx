import type { Metadata } from "next";
import BossCompanionView from "@/views/tools/boss-companion";

export const metadata: Metadata = {
  title: "TibiaRise - Boss Companion & Real-Time Sync Timers",
  description:
    "Crie salas sincronizadas em tempo real para cronometrar mecânicas de bosses no Tibia com alertas por voz nativos.",
};

export default function BossCompanionPage() {
  return <BossCompanionView />;
}
