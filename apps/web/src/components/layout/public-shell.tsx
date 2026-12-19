import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { type AbstractIntlMessages, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { WebsiteJsonLd } from "@/components/seo/website-json-ld";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import Providers from "@/components/utils/providers/providers";
import { buildLocalizedMetadata, SITE_URL } from "@/lib/seo";

/** Metadata shared by the public layouts ((public) and (profile)). */
export async function generatePublicMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Homepage" });
  const title = `${t("title")} | tibiarise`;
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

/** Site chrome for public pages; `messages` is what client components get. */
export function PublicShell({
  messages,
  children,
}: Readonly<{ messages: AbstractIntlMessages; children: React.ReactNode }>) {
  return (
    <NextIntlClientProvider messages={messages}>
      <WebsiteJsonLd />
      <Providers>
        <UnifiedShell>
          {children}
          <Toaster />
          <CookieConsent />
        </UnifiedShell>
      </Providers>
    </NextIntlClientProvider>
  );
}
