import { Toaster } from "@tibiarise/ui";
import type { Metadata } from "next";
import { DM_Mono, DM_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { WebsiteJsonLd } from "@/components/seo/website-json-ld";
import { ConditionalGoogleAnalytics } from "@/components/utils/cookie-consent/conditional-google-analytics";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import PageTransition from "@/components/utils/page-transition";
import Providers from "@/components/utils/providers/providers";
import { routing } from "@/i18n/routing";
import { buildAlternates, SITE_URL } from "@/lib/seo";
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const title = "Tibia Rise";
  const description =
    "Discover a new level of immersion in Tibia with TibiaRise.";

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: buildAlternates(locale, "/"),
    openGraph: {
      type: "website",
      url: `${SITE_URL}/${locale}`,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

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
        <link rel="shortcut icon" href="/mark.svg" type="image/x-icon" />
        <WebsiteJsonLd />
      </head>
      <body
        className={`${dmSans.variable} ${dmMono.variable} font-sans antialiased text-foreground bg-background`}
      >
        <NextIntlClientProvider messages={messages}>
          <Providers>
            <UnifiedShell>
              <PageTransition>{children}</PageTransition>
              <Toaster />
              <CookieConsent />
            </UnifiedShell>
          </Providers>
        </NextIntlClientProvider>
      </body>
      <ConditionalGoogleAnalytics
        gaId={String(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID)}
      />
    </html>
  );
}
