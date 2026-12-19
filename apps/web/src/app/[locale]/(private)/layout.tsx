import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import Providers from "@/components/utils/providers/providers";
import { OMIT_FROM_PRIVATE, omitMessages } from "@/i18n/client-messages";

/**
 * Fallback title for account pages that declare none ("Minha conta ·
 * tibiarise"). Pages that set their own title replace it.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "TopNav" });
  return {
    title: `${t("nav.account")} · tibiarise`,
    robots: { index: false, follow: false },
  };
}

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={omitMessages(messages, OMIT_FROM_PRIVATE)}
    >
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
