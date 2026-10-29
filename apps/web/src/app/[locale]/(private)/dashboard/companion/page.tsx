import type { Metadata } from "next";
import { CompanionSettings } from "@/components/companion/companion-settings";
import { accountTitle } from "@/services/account/account-title";
import { CompanionView } from "@/views/dashboard/companion";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("companion") };
}

export default function CompanionPage() {
  return (
    <CompanionView>
      <CompanionSettings />
    </CompanionView>
  );
}
