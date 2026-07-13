/**
 * Renders a JSON-LD `<script>` tag. `data` is JSON.stringify'd directly —
 * only pass structured-data objects built by this codebase, never raw
 * user input, since the output is not HTML-escaped by React in this context.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD is serialized from trusted structured data.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
