// The Google tag is set in the admin panel (Settings → Google tag). The owner pastes the
// snippet Google gives them, or just its ID. We keep the pasted text (shown back in the
// box) and the tag IDs found in it; the pages load Google's gtag.js for those IDs
// (GoogleAnalytics.tsx) and never run the pasted HTML.
//
// Why not run Google's snippet as pasted: since 2026 Google's default snippet loads gtm.js
// without a gtag('config') line. That snippet is meant for GTM- containers, whose settings
// live in Google's tag screens. Google calls a G-, AW- or GT- ID on gtm.js an unsupported
// setup, and without the config line it measures nothing. gtag.js with gtag('config') is
// the older snippet, and Google says it keeps working (checked 20 Dec 2026).

export const GOOGLE_TAG_SETTING = 'google_tag';
export const GOOGLE_TAG_MAX_CHARS = 5000;
const MAX_IDS = 3;

export interface GoogleTagSetting {
  html: string; // as pasted
  ids: string[]; // G- (Google Analytics), GT- (Google tag) or AW- (Google Ads)
  savedAt: string;
}

const TAG_ID = /\b(?:G|GT)-[A-Z0-9]{6,14}\b|\bAW-\d{6,14}\b/g;
const CONTAINER_ID = /\bGTM-[A-Z0-9]{4,12}\b/;
/** A tag ID as the pages accept it (checked again in the browser before loading). */
export const TAG_ID_SHAPE = /^(?:(?:G|GT)-[A-Z0-9]{6,14}|AW-\d{6,14})$/;

/** The tag IDs in what the admin pasted, or a plain-language reason why there are none. */
export function parseGoogleTag(text: string): { ids: string[]; error?: string } {
  const trimmed = text.trim();
  // An ID typed by hand may be in small letters; Google's snippets use capitals.
  const source = trimmed.length <= 20 ? trimmed.toUpperCase() : trimmed;
  const ids = [...new Set(source.match(TAG_ID) ?? [])];
  if (ids.length === 0) {
    if (CONTAINER_ID.test(source)) {
      return {
        ids,
        error: 'That is a Google Tag Manager container (GTM-…). This box takes the Google tag of your Google Analytics web stream: its ID starts with G-.',
      };
    }
    return { ids, error: 'No Google tag ID found. Paste the code Google gives you, or just the ID (it starts with G-, GT- or AW-).' };
  }
  if (ids.length > MAX_IDS) return { ids: [], error: `That holds ${ids.length} different tag IDs. Paste one Google tag.` };
  return { ids };
}
