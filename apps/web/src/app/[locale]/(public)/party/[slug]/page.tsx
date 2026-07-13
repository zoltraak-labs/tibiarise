import type { Metadata } from "next";
import { PublicPartyView } from "@/views/public-party";

export const metadata: Metadata = {
  title: "Party Profile | Tibia Rise",
};

export default function PublicPartyPage() {
  return <PublicPartyView />;
}
