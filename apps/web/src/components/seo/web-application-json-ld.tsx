import type { RatingSummary } from "@/domains/tool-rating";
import { SITE_URL } from "@/lib/seo";
import { JsonLd } from "./json-ld";

export function WebApplicationJsonLd({
  name,
  description,
  url,
  rating,
}: {
  name: string;
  description: string;
  url: string;
  /** Only pass a rating built from enough real votes. */
  rating?: RatingSummary;
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name,
        description,
        url,
        applicationCategory: "GameApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        publisher: { "@id": `${SITE_URL}/#organization` },
        ...(rating && {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating.average,
            ratingCount: rating.count,
            bestRating: 5,
            worstRating: 1,
          },
        }),
      }}
    />
  );
}
