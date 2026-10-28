import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { sanitizeCallbackUrl } from "@/lib/safe-redirect";
import { LoginCard } from "./login-card";

type LoginPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
};

export async function generateMetadata({
  params,
}: LoginPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LoginPage" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function LoginPage({
  params,
  searchParams,
}: LoginPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const callbackUrl =
    sanitizeCallbackUrl((await searchParams).callbackUrl) ??
    `/${locale}/dashboard`;

  // Already signed in: go straight to where they were heading.
  if (await auth()) redirect(callbackUrl);

  return <LoginCard callbackUrl={callbackUrl} />;
}
