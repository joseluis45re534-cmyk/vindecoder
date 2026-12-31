// Curated SAMPLE vehicle history reports — the single source of truth for both
// the homepage "See what a report catches" cards and the indexable /report/[id]
// sample pages. These 4 VINs are fictional (not decodable via the live GoodCar
// API — see report/[id]/page.tsx), so their content is fully static/curated
// rather than fetched. Every field here is illustrative example data, clearly
// labeled "Sample report" wherever it's rendered — never presented as a real
// individual vehicle's history.
//
// The photos are files of our own (public/images/samples/, 800x450, also the social
// preview). Each shows the sample's model and generation, and none needs a credit line:
// - Camry: unsplash.com photo-1621007947382-bb3c3994e3fb (Unsplash License), plate blurred
// - WRX: commons.wikimedia.org/wiki/File:20_Subaru_WRX_Base.jpg (CC0), a 2020 car; dealer's name on the car behind it blurred
// - Malibu: commons.wikimedia.org/wiki/File:2015_Chevrolet_Malibu_LS_in_Silver_Ice_Metallic,_front_left,_12-13-2026.jpg (CC0)
// - F-150: commons.wikimedia.org/wiki/File:22_Ford_F-150_Hybrid_Lariat.jpg (CC0), a 2022 truck

export interface SampleReport {
  vin: string;
  year: number;
  make: string;
  model: string;
  title: string; // "2021 Toyota Camry"
  bodyType: string;
  engine: string;
  drivetrain: string;
  transmission: string;
  country: string;
  img: string; // path on our own site
  alt: string;
  statusLabel: string; // homepage badge text, e.g. "Clean history"
  badgeClass: string; // Tailwind bg color for the badge
  finding: string; // one-line summary shown on the homepage card
  sections: {
    titleBrand: string;
    damage: string; // damage named in an auction listing or a title brand; the report has no accident reports
    odometer: string;
    theft: string;
    liens: string;
    auction: string;
    recalls: string;
  };
}

export const SAMPLE_REPORTS: SampleReport[] = [
  {
    vin: '4T1G11AK5MU546321',
    year: 2021,
    make: 'Toyota',
    model: 'Camry',
    title: '2021 Toyota Camry',
    bodyType: 'Sedan',
    engine: '2.5L I4',
    drivetrain: 'FWD',
    transmission: 'Automatic',
    country: 'USA',
    img: '/images/samples/toyota-camry.jpg',
    alt: 'Dark gray Toyota Camry parked by a row of loading docks',
    statusLabel: 'Clean history',
    badgeClass: 'bg-emerald-700',
    finding: 'No brands, liens, or theft records found. Odometer readings consistent.',
    sections: {
      titleBrand: 'Clean — no brands recorded',
      damage: 'None found',
      odometer: '62,340 mi — last of 5 reported readings',
      theft: 'No theft records found',
      liens: 'None found',
      auction: 'No auction records',
      recalls: '1 listed for the 2021 Camry — see if it is still open at nhtsa.gov/recalls',
    },
  },
  {
    vin: 'JF1VA2M62K980015S',
    year: 2019,
    make: 'Subaru',
    model: 'WRX',
    title: '2019 Subaru WRX',
    bodyType: 'Sedan',
    engine: '2.0L Turbo H4',
    drivetrain: 'AWD',
    transmission: 'Manual',
    country: 'USA',
    img: '/images/samples/subaru-wrx.jpg',
    alt: 'Blue Subaru WRX sedan in a parking lot',
    statusLabel: 'Theft record',
    badgeClass: 'bg-red-600',
    finding: 'A theft record is still active for this VIN. Confirm with the free NICB VINCheck and police before you buy.',
    sections: {
      titleBrand: 'Clean — no brands recorded',
      damage: 'None found',
      odometer: '41,120 mi — last of 4 reported readings',
      theft: 'Active theft record — confirm with NICB VINCheck',
      liens: 'None found',
      auction: 'No auction records',
      recalls: 'Listed for the 2019 WRX — see which are still open at nhtsa.gov/recalls',
    },
  },
  {
    vin: '1G1ZE5ST5FF21984W',
    year: 2015,
    make: 'Chevrolet',
    model: 'Malibu',
    title: '2015 Chevrolet Malibu',
    bodyType: 'Sedan',
    engine: '2.5L I4',
    drivetrain: 'FWD',
    transmission: 'Automatic',
    country: 'USA',
    img: '/images/samples/chevrolet-malibu.jpg',
    alt: 'Silver Chevrolet Malibu sedan parked beside a grassy bank',
    statusLabel: 'Salvage title',
    badgeClass: 'bg-amber-700',
    finding: 'Branded salvage after an insurance total loss. Expect heavy repairs.',
    sections: {
      titleBrand: 'Salvage — insurance total loss',
      damage: 'Front-end damage, named in a salvage-auction listing',
      odometer: '78,450 mi — last of 6 reported readings',
      theft: 'No theft records found',
      liens: 'None found',
      auction: '1 salvage-auction sale record',
      recalls: 'Listed for the 2015 Malibu — see which are still open at nhtsa.gov/recalls',
    },
  },
  {
    vin: '1FTFW1ED5PFA1234F',
    year: 2023,
    make: 'Ford',
    model: 'F-150',
    title: '2023 Ford F-150',
    bodyType: 'Pickup',
    engine: '3.5L V6',
    drivetrain: '4WD',
    transmission: 'Automatic',
    country: 'USA',
    img: '/images/samples/ford-f-150.jpg',
    alt: 'Silver Ford F-150 crew cab pickup in a studio',
    statusLabel: 'Lien on record',
    badgeClass: 'bg-violet-600',
    finding: 'A lien is on record for this truck. Get written proof that the loan is paid off before you pay.',
    sections: {
      titleBrand: 'Clean — no brands recorded',
      damage: 'None found',
      odometer: '18,760 mi — last of 3 reported readings',
      theft: 'No theft records found',
      liens: 'Lien on record — ask for the lender’s written release',
      auction: 'No auction records',
      recalls: 'Listed for the 2023 F-150 — see which are still open at nhtsa.gov/recalls',
    },
  },
];

const BY_VIN = new Map(SAMPLE_REPORTS.map((r) => [r.vin, r]));

export function getSampleReport(vin: string): SampleReport | undefined {
  return BY_VIN.get(vin.toUpperCase());
}

export function isSampleVin(vin: string): boolean {
  return BY_VIN.has(vin.toUpperCase());
}

/** The sample that shows what a check page is about. The others point to the clean one. */
const SAMPLE_FOR_CHECK: Record<string, string> = {
  'salvage-check': '1G1ZE5ST5FF21984W',
  'accident-check': '1G1ZE5ST5FF21984W',
  'flood-damage-check': '1G1ZE5ST5FF21984W',
  'stolen-vehicle-check': 'JF1VA2M62K980015S',
  'lien-check': '1FTFW1ED5PFA1234F',
};

export function sampleForCheck(slug: string): SampleReport {
  return getSampleReport(SAMPLE_FOR_CHECK[slug] ?? '') ?? SAMPLE_REPORTS[0];
}

/** The sample of a brand, or of one model, if there is one. */
export function sampleForVehicle(make: string, model?: string): SampleReport | undefined {
  return SAMPLE_REPORTS.find((r) => r.make === make && (!model || r.model === model));
}
