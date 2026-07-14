import { buildStaticSitemapXml, sitemapResponse } from "@/lib/sitemap";

export function GET() {
  return sitemapResponse(buildStaticSitemapXml());
}
