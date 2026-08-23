import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import Providers from "@/components/utils/providers/providers";

export const metadata: Metadata = {
  title: "Tibia Rise",
  robots: { index: false, follow: false },
};

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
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
