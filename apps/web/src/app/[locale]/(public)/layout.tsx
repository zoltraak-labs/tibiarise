import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { WebsiteJsonLd } from "@/components/seo/website-json-ld";
import { ConditionalGoogleAnalytics } from "@/components/utils/cookie-consent/conditional-google-analytics";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import Providers from "@/components/utils/providers/providers";
import { OMIT_FROM_PUBLIC, omitMessages } from "@/i18n/client-messages";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Homepage" });
  const title = `${t("title")} | TibiaRise`;
  const description = t("description");

  return {
    metadataBase: new URL(SITE_URL),
    ...buildLocalizedMetadata({ locale, path: "/", title, description }),
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={omitMessages(messages, OMIT_FROM_PUBLIC)}
    >
      <WebsiteJsonLd />
      <Providers>
        <UnifiedShell>
          {children}
          <Toaster />
          <CookieConsent />
        </UnifiedShell>
      </Providers>
      <ConditionalGoogleAnalytics
        gaId={String(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID)}
      />
    </NextIntlClientProvider>
  );
}
