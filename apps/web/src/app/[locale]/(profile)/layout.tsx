import { getMessages, setRequestLocale } from "next-intl/server";
import {
  generatePublicMetadata,
  PublicShell,
} from "@/components/layout/public-shell";
import {
  CHARACTER_CLIENT_MESSAGES,
  pickMessages,
} from "@/i18n/client-messages";

export const generateMetadata = generatePublicMetadata;

/**
 * Same chrome as (public), but client components only get the namespaces the
 * character pages read. Crawlers walk hundreds of thousands of these pages;
 * the full catalog (~160 KB) in every HTML was most of each response and of
 * every ISR write.
 */
export default async function ProfileLayout({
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
    <PublicShell messages={pickMessages(messages, CHARACTER_CLIENT_MESSAGES)}>
      {children}
    </PublicShell>
  );
}
