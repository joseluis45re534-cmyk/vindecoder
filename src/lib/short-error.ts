/** An error in a few words for the database, the admin box and the log: without email addresses,
 *  keys and Stripe session ids (one opens the buyer's report). */
export function shortError(err: unknown): string {
  // For a failed query, drizzle's message is the whole SQL. What went wrong is in its cause.
  const e = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  return (e instanceof Error ? e.message : String(e))
    .replace(/[^\s<>()"']+@[^\s<>()"']+/g, '(address)')
    .replace(/\b(?:sk|rk|pk|re|cs|whsec|sb)_[\w*]+|\beyJ[\w.-]+/gi, '(key)')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}
