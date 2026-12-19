import { SITE_URL } from "@/lib/seo";
import { JsonLd } from "./json-ld";

export function WebsiteJsonLd() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: "tibiarise",
            url: SITE_URL,
            logo: `${SITE_URL}/icons/icon-512x512.png`,
          },
          {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: "tibiarise",
            url: SITE_URL,
            publisher: { "@id": `${SITE_URL}/#organization` },
            potentialAction: {
              "@type": "SearchAction",
              target: {
                "@type": "EntryPoint",
                urlTemplate: `${SITE_URL}/en/character/{search_term_string}`,
              },
              "query-input": "required name=search_term_string",
            },
          },
        ],
      }}
    />
  );
}
