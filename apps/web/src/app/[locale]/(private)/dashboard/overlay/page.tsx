import { redirect } from "@/i18n/routing";

/** The overlay settings moved to the streaming studio. */
export default async function OverlayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/streamers/studio", locale });
}
