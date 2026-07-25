import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { DM_Mono, DM_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import Providers from "@/components/utils/providers/providers";
import { routing } from "@/i18n/routing";
import { privateRouteMetadata } from "@/lib/private-route-metadata";
import "../../globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-dm-sans",
});
const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
});

export const metadata: Metadata = privateRouteMetadata;

export default async function RootLayout(
  props: Readonly<{
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
  }>,
) {
  const params = await props.params;
  const { locale } = params;
  const { children } = props;

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  const messages = await getMessages();
  const _cookiesStore = await cookies();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
      </head>
      <body
        className={`${dmSans.variable} ${dmMono.variable} font-sans antialiased text-foreground bg-background`}
      >
        <NextIntlClientProvider messages={messages}>
          <Providers>
            <UnifiedShell>
              {children}
              <Toaster />
              <CookieConsent />
            </UnifiedShell>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
