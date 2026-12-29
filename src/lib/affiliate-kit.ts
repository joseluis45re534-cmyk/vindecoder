// What affiliates may say about our reports, and how to say that they are paid. Shown in their
// dashboard. The rules for our own pages apply here too (CLAUDE.md): only what a report really has.

import { reportPriceLine } from '@/lib/pricing';

export const DISCLOSURES = [
    { where: 'Next to a link', text: '(paid link)' },
    { where: 'At the start of an article', text: 'I earn a commission if you buy through links in this post.' },
    { where: 'In a video, spoken and at the top of the description', text: 'This is a paid link: I earn a commission if you buy a report.' },
];

export const TEXTS = [
    'Before you buy a used car, look up its VIN. CarVinLookup shows the title brands, odometer readings and salvage-auction records on record for that vehicle, and the recall campaigns for its make, model and year. The preview is free.',
    `A CarVinLookup vehicle history report costs ${reportPriceLine('short')}. You see a free preview of the vehicle before you pay.`,
];

export const DO_SAY = [
    'NMVTIS title data, from an approved NMVTIS data provider',
    'Damage on record, from salvage-auction listings',
    'Recall campaigns for the make, model and year',
    'A free preview before any payment',
];

export const DONT_SAY = [
    '"Accident report" or "accident-free": our reports have no police or body-shop data',
    '"Official", "government" or "DMV" report',
    'That a car is safe, clean or has no problems because nothing is on record',
    'License plate or window sticker lookup: not available yet',
    'Discounts, coupons or prices that are not on our pricing page',
];

export const BANNERS = [
    { file: '/affiliates/banner-300x250.png', width: 300, height: 250 },
    { file: '/affiliates/banner-728x90.png', width: 728, height: 90 },
    { file: '/affiliates/banner-320x100.png', width: 320, height: 100 },
];
