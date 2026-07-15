import { serializeJsonLd } from "@/lib/seo";

/** Renders safely serialized structured data in a JSON-LD script element. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: serializeJsonLd escapes script-closing delimiters.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
