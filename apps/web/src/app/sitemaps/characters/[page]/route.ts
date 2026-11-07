import { notFound } from "next/navigation";
import { buildCharacterSitemapXml, sitemapResponse } from "@/lib/sitemap";
import {
  getCharacterPartitionCount,
  getEligibleCharacters,
} from "@/services/sitemap/get-character-sitemap";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> },
) {
  const { page: rawPage } = await params;
  const page = Number(rawPage);
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page >= (await getCharacterPartitionCount())
  ) {
    notFound();
  }

  return sitemapResponse(
    buildCharacterSitemapXml(await getEligibleCharacters(page)),
  );
}
