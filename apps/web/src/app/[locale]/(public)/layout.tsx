import { Toaster } from "@/components/ui/sonner";
import PageTransition from "@/components/utils/page-transition";
import Providers from "@/components/utils/providers/providers";
import { UnifiedShell } from "@/components/layout/unified-shell";
import { routing } from "@/i18n/routing";
import { CookieConsent } from "@/components/utils/cookie-consent/cookie-consent";
import { ConditionalGoogleAnalytics } from "@/components/utils/cookie-consent/conditional-google-analytics";
import { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { Sora, Geist, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import "../../globals.css";

const sora = Sora({ subsets: ["latin"], variable: "--font-sora" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Tibia Rise",
};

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
  const cookiesStore = await cookies();


  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <meta name="title" content="Tibia Rise" />
        <meta
          name="description"
          content="Discover a new level of immersion in Tibia with TibiaRise."
        />

        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://tibiarise.app/" />
        <meta property="og:title" content="Tibia Rise" />
        <meta
          property="og:description"
          content="Discover a new level of immersion in Tibia with TibiaRise."
        />
        <meta property="og:image" content="https://i.imgur.com/MT1S4xX.png" />

        <meta property="twitter:card" content="summary_large_image" />
        <meta property="twitter:url" content="https://tibiarise.app/" />
        <meta property="twitter:title" content="Tibia Rise" />
        <meta
          property="twitter:description"
          content="Discover a new level of immersion in Tibia with TibiaRise."
        />
        <meta
          property="twitter:image"
          content="https://i.imgur.com/MT1S4xX.png"
        />

        <link rel="shortcut icon" href="/icon.svg" type="image/x-icon" />
      </head>
      <body
        className={`${sora.variable} ${geist.variable} ${jetbrainsMono.variable} font-sans antialiased text-foreground bg-background`}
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
