import { getMessages, setRequestLocale } from "next-intl/server";
import {
  generatePublicMetadata,
  PublicShell,
} from "@/components/layout/public-shell";
import { OMIT_FROM_PUBLIC, omitMessages } from "@/i18n/client-messages";

export const generateMetadata = generatePublicMetadata;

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
    <PublicShell messages={omitMessages(messages, OMIT_FROM_PUBLIC)}>
      {children}
    </PublicShell>
  );
}
