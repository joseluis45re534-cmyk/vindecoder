// JSON answers for work that takes minutes (writing a 4,000-word article, drawing
// pictures). A space goes out every 15 seconds so no browser or proxy gives up on
// a silent connection; the JSON follows at the end (leading spaces are valid
// JSON). The HTTP status has already been sent by then, so a failure comes back
// as { error } with status 200: callers must check `error`, not only `res.ok`.

export function longJson(work: () => Promise<object>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          /* the client left */
        }
      };
      send(' ');
      const beat = setInterval(() => send(' '), 15_000);
      let result: object;
      try {
        result = await work();
      } catch (err) {
        console.error('Long request failed:', err);
        result = { error: String(err instanceof Error ? err.message : err) };
      } finally {
        clearInterval(beat);
      }
      send(JSON.stringify(result));
      try {
        controller.close();
      } catch {
        /* the client left */
      }
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
