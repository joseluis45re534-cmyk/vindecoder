// Renders one or more JSON-LD blocks as server-rendered <script> tags so
// crawlers and AI assistants read the structured data without executing JS.
// "<" is written as \u003c (the same character to a JSON reader), so a text that
// contains "</script>", such as a question in an AI-written post, can't end the tag.

export default function JsonLd({ data }: { data: unknown | unknown[] }) {
  const items = Array.isArray(data) ? data : [data];
  return (
    <>
      {items.map((d, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }}
        />
      ))}
    </>
  );
}
