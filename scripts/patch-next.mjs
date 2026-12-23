// Keeps <title>, description, canonical and robots in <head> on every page.
//
// Since 15.5, Next.js's template for edge pages says `serveStreamingMetadata: true` and
// no longer reads `htmlLimitedBots` from next.config.ts, so those tags can arrive inside
// <body>, where Google and AI crawlers may miss them (Cloudflare preview, 23 Dec 2026:
// 195 of 365 pages). All our pages are edge pages. This changes that one line before each
// build ("prebuild" and "predev" in package.json), and stops the build when a Next.js
// update has changed it: then check whether htmlLimitedBots works again on edge pages.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const FROM = 'serveStreamingMetadata: true,';
const TO = 'serveStreamingMetadata: false,';

for (const dir of ['esm/', '']) {
  const file = new URL(`../node_modules/next/dist/${dir}build/templates/edge-ssr-app.js`, import.meta.url);
  const code = readFileSync(file, 'utf8');
  if (code.includes(TO)) continue;
  if (code.split(FROM).length !== 2) {
    console.error('patch-next: Next.js changed its edge page template. See scripts/patch-next.mjs.');
    process.exit(1);
  }
  writeFileSync(file, code.replace(FROM, TO));
  // The saved build cache still holds pages made with the old line, and doesn't notice.
  rmSync(new URL('../.next/cache/webpack', import.meta.url), { recursive: true, force: true });
}
console.log('patch-next: page metadata stays in <head>');
