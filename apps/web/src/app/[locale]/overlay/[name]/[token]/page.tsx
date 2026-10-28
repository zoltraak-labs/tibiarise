import { getMessages, setRequestLocale } from "next-intl/server";
import { OverlayPanel } from "@/components/overlay/overlay-panel";
import { OverlayProviders } from "@/components/overlay/overlay-providers";

export const metadata = { robots: { index: false, follow: false } };

/** OBS browser source: no shell, transparent background, 1920×1080 canvas. */
export default async function OverlayPage({
  params,
}: {
  params: Promise<{ locale: string; name: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <OverlayProviders locale={locale} messages={messages}>
      <style>{"html,body{background:transparent!important}"}</style>
      <OverlayPanel token={token} />
    </OverlayProviders>
  );
}
