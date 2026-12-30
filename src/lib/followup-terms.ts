// What people agree to on the "free vehicle preview" form, and the numbers our emails about their car
// keep to. The form, /terms and /privacy say the same: change them together, and give the text a new
// CONSENT_VERSION, because each row in D1 `followups` notes which one its person saw.

export const FOLLOWUP = {
  /** At most this many emails about one car, and no new car before ROUND_DAYS are over. */
  emails: 4,
  roundDays: 30,
  offerDays: 7,
} as const;

export const CONSENT_VERSION = '2026-12-30';
/** 'notice': the line under the button. 'box': a box they tick themselves. */
export const CONSENT_MODE: 'notice' | 'box' = 'notice';
