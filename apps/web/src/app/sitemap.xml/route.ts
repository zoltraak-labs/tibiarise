import {
  buildSitemapIndexXml,
  characterPartitionCount,
  sitemapResponse,
} from "@/lib/sitemap";
import { getEligibleCharacterCount } from "@/services/sitemap/get-character-sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  const characterCount = await getEligibleCharacterCount();
  return sitemapResponse(
    buildSitemapIndexXml(characterPartitionCount(characterCount)),
  );
}
