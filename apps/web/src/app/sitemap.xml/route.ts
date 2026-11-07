import { buildSitemapIndexXml, sitemapResponse } from "@/lib/sitemap";
import { getCharacterPartitionCount } from "@/services/sitemap/get-character-sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  return sitemapResponse(
    buildSitemapIndexXml(await getCharacterPartitionCount()),
  );
}
