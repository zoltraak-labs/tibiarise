import { getIndexNowConfig } from "@tibiarise/shared";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export function GET() {
  const config = getIndexNowConfig(process.env);
  if (!config) notFound();

  return new Response(config.key, {
    headers: {
      "Cache-Control": "public, max-age=300",
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
