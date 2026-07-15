import { notFound } from "next/navigation";
import {
  buildCharacterSitemapXml,
  characterPartitionCount,
  sitemapResponse,
} from "@/lib/sitemap";
import {
  getEligibleCharacterCount,
  getEligibleCharacters,
} from "@/services/sitemap/get-character-sitemap";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> },
) {
  const { page: rawPage } = await params;
  const page = Number(rawPage);
  const characterCount = await getEligibleCharacterCount();
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page >= characterPartitionCount(characterCount)
  ) {
    notFound();
  }

  return sitemapResponse(
    buildCharacterSitemapXml(await getEligibleCharacters(page)),
  );
}
