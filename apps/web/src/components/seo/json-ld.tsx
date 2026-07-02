/**
 * Renders a JSON-LD `<script>` tag. `data` is JSON.stringify'd directly —
 * only pass structured-data objects built by this codebase, never raw
 * user input, since the output is not HTML-escaped by React in this context.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
