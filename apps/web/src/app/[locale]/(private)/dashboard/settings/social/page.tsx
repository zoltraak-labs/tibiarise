import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { accountTitle } from "@/services/account/account-title";
import { getSocialSettings } from "@/services/social/settings";
import { SocialSettingsView } from "@/views/dashboard/social-settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Social.settings");
  return { title: await accountTitle({ text: t("title") }) };
}

export default async function SocialSettingsPage() {
  const email = (await auth())?.user?.email;
  if (!email) redirect("/login");
  const settings = await getSocialSettings(email);
  if (!settings) redirect("/dashboard");
  return <SocialSettingsView initial={settings} />;
}
