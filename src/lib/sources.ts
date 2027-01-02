// Authority sources cited on money pages and how-to guides — one list so a
// dead link is fixed once. Add a URL only after confirming it is live.
// Verified live 2026-11-24 (NHTSA pages via search index — nhtsa.gov blocks bots).
export const SRC = {
  nmvtis: { label: 'NMVTIS — consumer information (U.S. Department of Justice)', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_consumers' },
  nmvtisTips: { label: 'NMVTIS — tips for buying a used vehicle', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_buyingtips' },
  nicb: { label: 'NICB VINCheck — free theft and salvage screen', href: 'https://www.nicb.org/vincheck' },
  nhtsaRecalls: { label: 'NHTSA — check for recalls by VIN or license plate', href: 'https://www.nhtsa.gov/recalls' },
  nhtsaOdometer: { label: 'NHTSA — odometer fraud', href: 'https://www.nhtsa.gov/vehicle-safety/odometer-fraud' },
  vpic: { label: 'NHTSA vPIC — public VIN decoder', href: 'https://vpic.nhtsa.dot.gov/decoder/' },
  vpicAbout: { label: 'NHTSA vPIC — what the decoder covers', href: 'https://vpic.nhtsa.dot.gov/About' },
  cfr565: { label: '49 CFR Part 565 — federal VIN requirements (eCFR)', href: 'https://www.ecfr.gov/current/title-49/subtitle-B/chapter-V/part-565' },
  dppa: { label: "Driver's Privacy Protection Act, 18 U.S.C. § 2721 (Cornell LII)", href: 'https://www.law.cornell.edu/uscode/text/18/2721' },
  ftcDealer: { label: 'FTC — buying a used car from a dealer', href: 'https://consumer.ftc.gov/articles/buying-used-car-dealer' },
  ftcUsed: { label: 'FTC — used cars consumer advice', href: 'https://consumer.ftc.gov/features/feature-0040-used-cars' },

  // Added for long-form blog posts (src/lib/article-facts.ts). Verified live
  // 2026-12-02; ftc.gov, nhtsa.gov and consumerfinance.gov block bots, so those
  // were confirmed through the search index. The eCFR redirects bots too, so
  // regulations link to Cornell LII's copy.
  nmvtisProviders: { label: 'NMVTIS — approved data providers (U.S. Department of Justice)', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_vehiclehistory' },
  nmvtisStates: { label: 'NMVTIS — state participation (U.S. Department of Justice)', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_states' },
  nicbTerms: { label: 'NICB VINCheck — terms of use (what it covers)', href: 'https://www.nicb.org/vincheck/terms-use-vincheck' },
  nicbBuying: { label: 'NICB — buying a used vehicle: cloning, flood and online scams', href: 'https://www.nicb.org/prevent-fraud-theft/buying-vehicle' },
  nicbTheft: { label: 'NICB — prevent vehicle theft', href: 'https://www.nicb.org/prevent-vehicle-theft' },
  nhtsaOdometerRule: { label: 'NHTSA — odometer disclosure requirements', href: 'https://www.nhtsa.gov/press-releases/consumer-alert-changes-odometer-disclosure-requirements' },
  nhtsaImport: { label: 'NHTSA — importing a vehicle: FAQs', href: 'https://www.nhtsa.gov/importing-vehicle/importation-and-certification-faqs' },
  epaImport: { label: 'EPA — importing vehicles and engines', href: 'https://www.epa.gov/importing-vehicles-and-engines' },
  epaImportLearn: { label: 'EPA — learn about importing vehicles and engines', href: 'https://www.epa.gov/importing-vehicles-and-engines/learn-about-importing-vehicles-and-engines' },
  cbpImport: { label: 'CBP — importing a car', href: 'https://www.cbp.gov/trade/basic-import-export/importing-car' },
  afdcEv: { label: 'U.S. Department of Energy — maintenance of electric vehicles', href: 'https://afdc.energy.gov/vehicles/electric-maintenance' },
  ftcUsedCarRule: { label: "FTC — dealer's guide to the Used Car Rule", href: 'https://www.ftc.gov/business-guidance/resources/dealers-guide-used-car-rule' },
  ftcOnline: { label: 'FTC — what to know when buying a used car online', href: 'https://consumer.ftc.gov/consumer-alerts/2024/07/what-know-when-buying-used-car-online' },
  ftcCoolingOff: { label: 'FTC — the Cooling-Off Rule', href: 'https://consumer.ftc.gov/articles/buyers-remorse-ftcs-cooling-rule-may-help' },
  ftcReportScam: { label: 'FTC — vehicle history report scams', href: 'https://consumer.ftc.gov/consumer-alerts/2018/10/steering-clear-vehicle-history-report-scams' },
  ftcPhonySales: { label: 'FTC — phony online car sales', href: 'https://consumer.ftc.gov/consumer-alerts/2019/06/put-brakes-phony-online-car-sales' },
  ftcFakeCheck: { label: 'FTC — fake check scams that target online car sellers', href: 'https://consumer.ftc.gov/consumer-alerts/2025/02/fake-check-scam-targets-online-car-sellers' },
  ftcFakeDealer: { label: 'FTC — scammers spoofing car dealership websites', href: 'https://consumer.ftc.gov/consumer-alerts/2026/09/scammers-are-spoofing-car-dealership-websites-what-you-need-know' },
  ftcTradeIn: { label: 'FTC — trade-ins and negative equity', href: 'https://consumer.ftc.gov/articles/auto-trade-ins-and-negative-equity-when-you-owe-more-your-car-worth' },
  ftcFinance: { label: 'FTC — financing or leasing a car', href: 'https://consumer.ftc.gov/articles/financing-or-leasing-car' },
  ftcServiceContract: { label: 'FTC — auto warranties and service contracts', href: 'https://consumer.ftc.gov/articles/auto-warranties-and-auto-service-contracts' },
  cfpbGap: { label: 'CFPB — what GAP insurance covers', href: 'https://www.consumerfinance.gov/ask-cfpb/what-is-guaranteed-asset-protection-gap-insurance-en-797/' },
  usaDmv: { label: 'USA.gov — find your state motor vehicle agency', href: 'https://www.usa.gov/state-motor-vehicle-services' },
  aamvaVin: { label: 'AAMVA — VIN inspections (association of the state motor vehicle agencies)', href: 'https://aamva.org/policy/policy-positions/vin-inspection' },
  usaConsumer: { label: 'USA.gov — state consumer protection offices', href: 'https://www.usa.gov/state-consumer' },
  usaAg: { label: 'USA.gov — state attorneys general', href: 'https://www.usa.gov/state-attorney-general' },
  usaCarComplaints: { label: 'USA.gov — complaints about cars and dealers', href: 'https://www.usa.gov/car-complaints' },
  usaAuctions: { label: 'USA.gov — government auctions and sales', href: 'https://www.usa.gov/auctions-and-sales' },
  usaBuyGov: { label: 'USA.gov — buying from the government', href: 'https://www.usa.gov/buy-from-government' },
  vinDefs: { label: '49 CFR 565.12 — VIN definitions (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/565.12' },
  vinApplies: { label: '49 CFR 565.11 — which vehicles need a standard VIN (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/565.11' },
  motorVehicle: { label: '49 U.S.C. § 30102 — what counts as a motor vehicle (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/30102' },
  vinPlacement: { label: '49 CFR 565.13 — where the VIN must be (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/565.13' },
  vinContent: { label: '49 CFR 565.15 — what each VIN position means (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/565.15' },
  vinTamper: { label: '18 U.S.C. § 511 — altering or removing a VIN (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/18/511' },
  odoDisclosure: { label: '49 CFR 580.5 — odometer disclosure (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/580.5' },
  odoExempt: { label: '49 CFR 580.17 — odometer disclosure exemptions (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/580.17' },
  odoBan: { label: '49 U.S.C. § 32703 — odometer tampering is prohibited (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32703' },
  odoTransfer: { label: '49 U.S.C. § 32705 — mileage disclosure on transfer (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32705' },
  odoDamages: { label: '49 U.S.C. § 32710 — odometer fraud lawsuits (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32710' },
  nmvtisInsurers: { label: '28 CFR 25.55 — what insurers report to NMVTIS (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/28/25.55' },
  nmvtisYards: { label: '28 CFR 25.56 — what junk and salvage yards report to NMVTIS (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/28/25.56' },
  recallFree: { label: '49 U.S.C. § 30120 — free recall remedies (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/30120' },
  importExempt: { label: '49 U.S.C. § 30112 — imports and the 25-year exemption (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/30112' },
  buyersGuide: { label: '16 CFR 455.2 — the Buyers Guide (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/16/455.2' },
  coolingOffExempt: { label: '16 CFR 429.3 — Cooling-Off Rule exemptions (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/16/429.3' },
  impliedWarranty: { label: '15 U.S.C. § 2308 — limits on disclaiming implied warranties (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/15/2308' },
  uccTitle: { label: 'UCC § 2-312 — warranty of title (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/2/2-312' },
  uccMerchant: { label: 'UCC § 2-314 — implied warranty of merchantability (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/2/2-314' },
  uccDisclaim: { label: 'UCC § 2-316 — excluding warranties, "as is" (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/2/2-316' },

  // Model pages' NHTSA data (scripts/fetch-model-nhtsa.mjs). Verified live
  // 2026-12-12 through the search index (nhtsa.gov blocks bots).
  nhtsaRatings: { label: 'NHTSA — 5-Star Safety Ratings', href: 'https://www.nhtsa.gov/ratings' },
  // "Never compare star ratings from the old and new systems to each other." Confirmed through the search index 2027-01-01.
  starsSince2011: { label: 'NHTSA — remarks on the new 5-Star Safety Ratings, October 5, 2010 (PDF)', href: 'https://www.nhtsa.gov/sites/nhtsa.gov/files/strickland_5-star_event_10052010.pdf' },
  // NHTSA's list of every recall campaign, behind the count by company on /most-recalled-cars. Verified live 2026-12-31.
  nhtsaRecallList: { label: 'NHTSA — Recalls Data, the list of all recall campaigns', href: 'https://data.transportation.gov/Automobiles/Recalls-Data/6axg-epim' },
  // NHTSA's report DOT HS 813 687 in the National Transportation Library, read in full 2026-12-31.
  recallRates: { label: 'NHTSA — Vehicle Safety Recall Completion Rates, January 2025 (National Transportation Library)', href: 'https://rosap.ntl.bts.gov/view/dot/79374' },
  // Recall lookups and the buyer's rights, for /recalls. Cornell's pages and Check To Protect read in full 2027-01-01, NHTSA's
  // through the search index.
  recallLookupRule: { label: '49 CFR 573.15 — free recall lookups that car makers must offer (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/573.15' },
  recallRefund: { label: '49 CFR 573.13 — refunds for repairs paid before a recall (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/573.13' },
  recallLetters: { label: '49 CFR 577.7 — when and to whom recall letters go (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/577.7' },
  checkToProtect: { label: 'Check To Protect — recalls by license plate or VIN (National Safety Council)', href: 'https://www.checktoprotect.org/' },
  checkToProtectFaq: { label: 'Check To Protect — questions about recalls', href: 'https://www.checktoprotect.org/faqs/' },
  recallClocks: { label: 'NHTSA — look up recalls when the clocks change', href: 'https://www.nhtsa.gov/press-releases/consumer-alert-change-your-clocks-check-safety-recalls' },
  fordRecallFaq: { label: "Ford — recalls don't expire, customer satisfaction programs often do", href: 'https://www.ford.com/support/recalls-details/' },
  saferCarApp: { label: 'NHTSA — SaferCar app with recall alerts', href: 'https://www.nhtsa.gov/campaign/safercar-app' },
  nhtsaApis: { label: 'NHTSA — datasets and APIs (ratings, recalls, complaints)', href: 'https://www.nhtsa.gov/nhtsa-datasets-and-apis' },
  nhtsaComplaints: { label: 'NHTSA — report a vehicle safety problem', href: 'https://www.nhtsa.gov/report-a-safety-problem' },

  // Motorcycle VIN guide (src/lib/how-to.ts). Verified live 2026-12-13.
  certLabel: { label: '49 CFR 567.4 — certification labels, where they go and what they list (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/567.4' },
  vinReporting: { label: '49 CFR 565.16 — VIN decoding information filed with NHTSA (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/565.16' },

  // Read in full 2026-12-16, when the fact pack was corrected against its pages.
  buyersGuideContract: { label: '16 CFR 455.3 — the Buyers Guide is part of the sales contract (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/16/455.3' },
  odoRepair: { label: '49 U.S.C. § 32704 — repairing or replacing an odometer (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32704' },
  salvageDef: { label: '28 CFR 25.52 — what NMVTIS counts as a salvage automobile (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/28/25.52' },

  // Liens (/lien-check). Every page read 2026-12-16; dmv.ny.gov refuses scripts
  // but opens in a browser.
  nyTitle: { label: 'New York DMV — titles: transfers, liens and duplicates', href: 'https://dmv.ny.gov/titles/certificate-of-title' },
  nyLienStatus: { label: 'New York DMV — check a title or lien status online', href: 'https://dmv.ny.gov/titles/check-a-title-or-lien-status' },
  nyLienRelease: { label: 'New York DMV — adding or removing a lienholder', href: 'https://dmv.ny.gov/titles/add-or-remove-a-lienholder' },
  nyBuyer: { label: 'New York DMV — let the buyer be aware (private sales)', href: 'https://dmv.ny.gov/brochure/let-the-buyer-be-aware' },
  vtLiens: { label: 'Vermont DMV — title liens and the online lien check', href: 'https://dmv.vermont.gov/tax-title/vehicle-title/title-liens' },
  neServices: { label: 'Nebraska DMV — online services, including the free title and lien inquiry', href: 'https://dmv.nebraska.gov/services' },
  wvTitles: { label: 'West Virginia DMV — titles and lien releases', href: 'https://dmv.wv.gov/titles' },
  // Read 2027-01-02, with the lookups in ./lien-lookups.ts; Ohio's page through the search index.
  azLiens: { label: 'Arizona MVD — vehicle liens and the free title check', href: 'https://azdot.gov/mvd/services/registration-plates-title/vehicle-liens' },
  ohLienRelease: { label: 'Ohio BMV — how a lien is released from a title', href: 'https://www.bmv.ohio.gov/titles-lien-release.aspx' },
  nvRecords: { label: 'Nevada DMV — who can get a vehicle record', href: 'https://dmv.nv.gov/records.htm' },
  // For /license-plate-lookup, with the lookups in ./plate-lookups.ts. Read 2027-01-02.
  dppaFalse: { label: "18 U.S.C. § 2722 — getting an owner's data for a reason that isn't allowed (Cornell LII)", href: 'https://www.law.cornell.edu/uscode/text/18/2722' },
  caSmog: { label: 'California Bureau of Automotive Repair — smog check history by VIN or plate', href: 'https://www.bar.ca.gov/inspection' },
  caRegistration: { label: 'California DMV — vehicle registration status', href: 'https://www.dmv.ca.gov/portal/vehicle-registration/vehicle-registration-status/' },
  nycTowed: { label: 'NYC311 — towed vehicles in New York City', href: 'https://portal.311.nyc.gov/article/?kanumber=KA-02055' },
  baltimoreTickets: { label: 'City of Baltimore — parking, red light, and speeding tickets', href: 'https://pay.baltimorecity.gov/parkingfines' },
  txLien: { label: 'Texas DMV — adding or removing a lien', href: 'https://www.txdmv.gov/motorists/buying-or-selling-a-vehicle/add-remove-lien' },
  inLien: { label: 'Indiana BMV — liens on a title', href: 'https://www.in.gov/bmv/titles/liens' },
  orBuySell: { label: 'Oregon DMV — buying or selling a vehicle', href: 'https://www.oregon.gov/odot/dmv/pages/vehicle/buysell.aspx' },
  uccLien: { label: 'UCC § 9-315 — a lender\'s claim after the car is sold (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/9/9-315' },
  uccRepairLien: { label: 'UCC § 9-333 — liens for repairs and other services (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/9/9-333' },

  // For the calculators. Read on the pages themselves 2026-12-31 (consumerfinance.gov answers automated requests with 403).
  cfpbCompareLoans: { label: 'CFPB — how to compare auto loan offers', href: 'https://www.consumerfinance.gov/ask-cfpb/how-do-i-compare-auto-loan-offers-what-should-i-look-at-besides-the-monthly-payment-en-753/' },
  fedRentCharge: { label: 'Federal Reserve — the rent charge of a vehicle lease', href: 'https://www.federalreserve.gov/pubs/leasing/resource/consider/ongoing_info6.htm' },

  // For /affiliates. Confirmed through the search index 2026-12-29 (ftc.gov blocks bots).
  ftcEndorsements: { label: "FTC's Endorsement Guides: What People Are Asking", href: 'https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking' },

  // Totaled and flooded cars, state title rules and air bag parts (src/lib/problem-figures.ts and its pages). Every page
  // was read 2026-12-31; nhtsa.gov and ftc.gov were confirmed through the search index. CCC's and CARFAX's own pages
  // refuse scripts, so their figures are cited from the trade press that printed them.
  cccShare: { label: 'Repairer Driven News — CCC mid-year figures on total losses (October 2026)', href: 'https://www.repairerdrivennews.com/2026/10/19/ccc-mid-year-collision-repair-trends-update-show-more-expensive-claims-total-losses/' },
  cccValues: { label: 'Claims Journal — CCC figures on the age and value of totaled cars (October 2026)', href: 'https://www.claimsjournal.com/news/national/2026/10/15/340722.htm' },
  mitchellEv: { label: 'Mitchell — total losses among electric and combustion cars (first quarter of 2026)', href: 'https://www.mitchell.com/insights/news-release/auto-physical-damage/hybrid-vehicle-collision-claims-hit-record-high-first' },
  iihsLosses: { label: 'IIHS-HLDI — insurance losses by make and model', href: 'https://www.iihs.org/research-areas/auto-insurance/insurance-losses-by-make-and-model' },
  nvSalvage: { label: 'Nevada DMV — salvage vehicles', href: 'https://dmv.nv.gov/salvage.htm' },
  iaSalvage: { label: 'Iowa Code § 321.52 — wrecked and salvage vehicles', href: 'https://www.legis.iowa.gov/docs/code/321.52.pdf' },
  wiBrands: { label: 'Wisconsin DMV — flood-damaged vehicles and other title brands', href: 'https://wisconsindot.gov/pages/dmv/vehicles/title-plates/brands.aspx' },
  moSalvage: { label: 'Missouri Revised Statutes § 301.010 — what a salvage vehicle is', href: 'https://revisor.mo.gov/main/OneSection.aspx?section=301.010' },
  // Confirmed through the search index 2027-01-01, like the two lines of the manual it is cited for (over 100%; hail, paint and sales tax left out).
  txSalvageManual: { label: 'Texas DMV — salvage vehicle manual (January 2026)', href: 'https://www.txdmv.gov/sites/default/files/body-files/Salvage_Nonrepairable_Manual.pdf' },
  txTotaled: { label: 'Texas Department of Insurance — what “totaled” means', href: 'https://www.tdi.texas.gov/tips/car-totaled.html' },
  txSalvage: { label: 'Texas DMV — salvage brands', href: 'https://www.txdmv.gov/motorists/buying-or-selling-a-vehicle/title-check-look-before-you-buy/salvage-brands' },
  mnFlood: { label: 'Minnesota Statutes § 325F.6642 — "flood damaged" on a title', href: 'https://www.revisor.mn.gov/statutes/cite/325F.6642' },
  floodStates: { label: 'Carrier Management — CARFAX estimates of water-damaged cars by state (October 2026)', href: 'https://www.carriermanagement.com/news/2026/10/13/292656.htm' },
  floodStates2024: { label: 'Auto Remarketing — the same estimates for September 2024', href: 'https://www.autoremarketing.com/ar/retail/top-10-states-currently-containing-most-water-damaged-cars' },
  floodCities: { label: 'Carrier Management — CARFAX estimates by city (August 2025)', href: 'https://www.carriermanagement.com/news/2025/08/28/278879.htm' },
  floodHelene: { label: 'Autobody News — cars flooded by Hurricane Helene (October 2024)', href: 'https://www.autobodynews.com/news/hurricane-helene-floods-138-000-vehicles-across-6-states' },
  floodMilton: { label: 'Auto Remarketing — cars flooded by Hurricanes Milton and Ian (October 2024)', href: 'https://www.autoremarketing.com/ar/analysis/carfax-updates-flood-damage-estimates-following-hurricane-milton/' },
  nicbStorms: { label: 'Claims Journal — NICB counts for Hurricanes Harvey, Irma, Sandy and Katrina (October 2017)', href: 'https://www.claimsjournal.com/news/southcentral/2017/10/20/281217.htm' },
  ftcFlood: { label: 'FTC — how to steer clear of a flood-damaged car', href: 'https://consumer.ftc.gov/consumer-alerts/2022/11/how-steer-clear-flood-damaged-car' },
  nhtsaEv: { label: 'NHTSA — electric and hybrid vehicles, battery safety', href: 'https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles' },
  nhtsaEvDamaged: { label: 'NHTSA — guidance for owners of damaged electric and hybrid vehicles (PDF)', href: 'https://www.nhtsa.gov/sites/nhtsa.gov/files/811577-interimguidehev-hv-batt_owner-v2.pdf' },
  nhtsaAirBags: { label: 'NHTSA — deadly air bag inflator replacements: what to know', href: 'https://www.nhtsa.gov/air-bags/deadly-air-bag-replacements' },
  nhtsaAirBagAlert: { label: 'NHTSA — consumer alert of September 3, 2026: an 11th death', href: 'https://www.nhtsa.gov/press-releases/banned-chinese-air-bag-inflator-kills-11th-person-us' },
  stickerLaw: { label: '15 U.S.C. § 1232 — what the price label of a new car must show (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/15/1232' },
  stickerPenalty: { label: '15 U.S.C. § 1233 — penalties for a missing or removed label (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/15/1233' },
  fuelLabelLaw: { label: '49 U.S.C. § 32908 — the fuel economy label (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32908' },
  // For /odometer-check and /flood-damage-check, and the lists behind their tables (./mileage-lookups.ts, ./flood-titles.ts).
  // Read 2027-01-01; nhtsa.gov, ftc.gov, nicb.org and flhsmv.gov were confirmed through the search index.
  odoPenalty: { label: '49 U.S.C. § 32709 — penalties for odometer fraud (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32709' },
  odoStudy: { label: 'NHTSA — the study behind its figure of 450,000 cars a year (April 2002, PDF)', href: 'https://www.nhtsa.gov/sites/nhtsa.gov/files/doths809441.pdf' },
  rollbacks: { label: 'Carrier Management — CARFAX estimates of rolled-back odometers (December 2026)', href: 'https://www.carriermanagement.com/news/2026/12/17/294836.htm' },
  nmvtisStateData: { label: '28 CFR 25.54 — the mileage that states report to NMVTIS (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/28/25.54' },
  // Read 2027-01-02: New York's open data of every inspection, and records that a state sells to somebody who isn't the owner.
  nyInspections: { label: 'New York State DMV — every vehicle inspection of the last five years, with the mileage (open data)', href: 'https://data.ny.gov/d/vezn-fmmk' },
  nyInspectionRule: { label: 'New York State DMV — most vehicles need an inspection every 12 months', href: 'https://dmv.ny.gov/inspections/about-new-york-state-inspections' },
  milesPerYear: { label: 'U.S. Department of Energy — miles a household vehicle is driven in a year, by age (survey of 2017)', href: 'https://www.energy.gov/cmei/vehicles/articles/fotw-1046-september-10-2018-average-household-vehicle-was-driven-10200-miles' },
  milesPerResident: { label: 'Federal Highway Administration — miles driven per resident, by state (2023)', href: 'https://www.fhwa.dot.gov/policyinformation/statistics/2023/ps1.cfm' },
  gaPrintout: { label: 'Georgia Department of Revenue — the $1 printout about a vehicle', href: 'https://dor.georgia.gov/motor-vehicles/dealer-registration-business-partners/limited-consumer-information' },
  moMileage: { label: 'Missouri Department of Revenue — form 4803, for the mileage history of a vehicle (PDF)', href: 'https://dor.mo.gov/forms/4803.pdf' },
  orOdometer: { label: 'Oregon DMV — records for sale, with the odometer history', href: 'https://www.oregon.gov/odot/dmv/pages/records/available.aspx' },
  waRecords: { label: 'Washington State Department of Licensing — vehicle record request (PDF)', href: 'https://dol.wa.gov/forms/view/224003/download?inline=' },
  wiTitleTerms: { label: 'Wisconsin DMV — glossary, with the mileage notes on a title', href: 'https://wisconsindot.gov/Pages/online-srvcs/title-vehicle/glossary.aspx' },
  ftcFloodTitle: { label: 'FTC — flood-damaged cars, and what a flood title means', href: 'https://consumer.ftc.gov/consumer-alerts/2018/10/dont-get-swamped-buying-flood-damaged-car' },
  nicbFloodSigns: { label: 'NICB — where to look for flood damage', href: 'https://www.nicb.org/news/news-releases/after-hurricane-ian-floodwaters-receded-flood-damaged-vehicles-hit-resell-market' },
  txWater: { label: 'Texas DMV — how to spot a water-damaged vehicle', href: 'https://www.txdmv.gov/motorists/buying-or-selling-a-vehicle/title-check-look-before-you-buy/water-damage' },
  flFlood: { label: 'Florida Highway Safety and Motor Vehicles — flooded vehicles', href: 'https://www.flhsmv.gov/safety-center/consumer-education/consumer-advisory-flooded-vehicles/' },
  // For /stolen-vehicle-check; the lookups themselves are in ./theft-lookups.ts. Read 2027-01-01.
  ncic: { label: 'FBI — National Crime Information Center (NCIC), the police database', href: 'https://le.fbi.gov/informational-tools/ncic' },
  wspStolen: { label: 'Washington State Patrol — who can check whether a car is recorded as stolen', href: 'https://wsp.wa.gov/driver/schedule-a-vin/' },
  khpUsed: { label: 'Kansas Highway Patrol — researching a used car', href: 'https://kansashighwaypatrol.gov/get-a-vin-inspection/researching-a-used-car/' },
  austinUsed: { label: 'Austin Police Department — buying a used vehicle', href: 'https://www.austintexas.gov/police/buying-used-vehicle' },
  rcmpUsed: { label: 'Royal Canadian Mounted Police — signs of a tampered VIN', href: 'https://www.rcmp.ca/en/bc/safety-tips/theft-and-vandalism/buying-pre-owned-vehicle' },
  cpicAbout: { label: 'Canadian Police Information Centre — questions about the stolen vehicle search', href: 'https://cpic-cipc.ca/about-apropos-eng.htm' },
  sdCloned: { label: 'South Dakota Department of Revenue — cloned vehicles', href: 'https://dor.sd.gov/newsroom/beware-of-the-cloned-vehicle-scams-when-purchasing-a-vehicle/' },
  uccGoodTitle: { label: 'UCC § 2-403 — which rights a buyer gets from the seller (Cornell LII)', href: 'https://www.law.cornell.edu/ucc/2/2-403' },
  // Heavy trucks (/how-to/semi-truck-vin). The rules were read in full 2027-01-01, the makers' manuals opened in a browser that day.
  stageLabel: { label: '49 CFR 567.5 — labels on vehicles built in more than one stage (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/567.5' },
  usdotMarking: { label: '49 CFR 390.21 — company name and USDOT number on a truck (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/390.21' },
  truckRecords: { label: '49 CFR 396.3 — the maintenance file that trucking companies keep (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/396.3' },
  truckInspection: { label: '49 CFR 396.17 — the yearly inspection of trucks and trailers (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/396.17' },
  automobileDef: { label: '49 U.S.C. § 32901 — what federal law calls an automobile (Cornell LII)', href: 'https://www.law.cornell.edu/uscode/text/49/32901' },
  gvwrDef: { label: '49 CFR 571.3 — gross vehicle weight rating and other definitions (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/571.3' },
  gliderDef: { label: '40 CFR 1037.801 — glider kits and glider vehicles (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/40/1037.801' },
  vinKeys: { label: "NHTSA vPIC — the makers' own VIN keys (Manufacturer Information Database)", href: 'https://vpic.nhtsa.dot.gov/mid/' },
  freightlinerKey: { label: 'Freightliner — VIN key for trucks built since May 2000 (PDF)', href: 'https://dtnacontent-dtna.prd.freightliner.com/content/dam/public/ApplicationHelp/excelerator/NEW%20VIN%20CODING%20FTL%20042219.pdf' },
  cascadiaManual: { label: "Freightliner — driver's manual of the new Cascadia (PDF)", href: 'https://dtnacontent-dtna.prd.freightliner.com/content/dam/public/dtna-servicelit/dtna/pdfs/en_us/freightliner/drivers-manuals/New%20Cascadia%20Driver%27s%20Manual_.pdf' },
  kenworthManual: { label: 'Kenworth — body builder manual for the T680 and T880 (2015, PDF)', href: 'https://www.kenworth.com/media/g5gi1yis/kenworth-t680-t880-body-builder-manual-2015.pdf' },
  mackManual: { label: 'Mack — body builder instructions for heavy trucks (2021, PDF)', href: 'https://www.macktrucks.com/media/files/parts-and-service/support/body-builders/manuals/heavy-duty/mack-section-0-hd.pdf' },
  peterbiltManual: { label: 'Peterbilt — maintenance manual for conventional models (2017, PDF)', href: 'https://www.peterbilt.com/static-assets/documents/resources/conventional_model_maintenance_manual.pdf' },
  // The crash and inspection lookup (/semi-truck-vin-check). Rules and definitions read 2027-01-02. SAFER turns our connection away, so its
  // words come from the search index of its own pages.
  fmcsaCrashes: { label: 'FMCSA — Crash File, the reported crashes of trucks and buses (open data)', href: 'https://data.transportation.gov/Trucking-and-Motorcoaches/Crash-File/aayw-vxb3/about_data' },
  fmcsaInspections: { label: 'FMCSA — Vehicle Inspection File, the roadside inspections since 2024 (open data)', href: 'https://data.transportation.gov/Trucking-and-Motorcoaches/Vehicle-Inspection-File/fx4q-ay7w/about_data' },
  fmcsaViolations: { label: 'FMCSA — Vehicle Inspections and Violations, the defects they found (open data)', href: 'https://data.transportation.gov/Trucking-and-Motorcoaches/Vehicle-Inspections-and-Violations/876r-jsdb/about_data' },
  fmcsaReportable: { label: 'FMCSA — which truck and bus crashes are reported (PDF)', href: 'https://www.fmcsa.dot.gov/sites/fmcsa.dot.gov/files/docs/Truck_and_Bus_Crashes_Reportable_to_FMCSA_508CLN.pdf' },
  fmcsaGlossary: { label: 'FMCSA — inspection levels, “out of service” and other terms', href: 'https://www.fmcsa.dot.gov/registration/inspection-file-glossary-terms' },
  safer: { label: 'FMCSA SAFER — the free record of a trucking company, by USDOT number', href: 'https://safer.fmcsa.dot.gov/CompanySnapshot.aspx' },
  truckYearlyList: { label: '49 CFR 396, Appendix A — what fails a truck at its yearly inspection (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/appendix-A_to_part_396' },
  truckLeaks: { label: '49 CFR 396.5 — no oil or grease leaks (Cornell LII)', href: 'https://www.law.cornell.edu/cfr/text/49/396.5' },
  // Crash reports (/accident-check). Georgia's address turns us away, so its words come from the search index; the others were read 2027-01-02.
  arCrashes: { label: 'Arkansas State Police — free search for crash reports by VIN', href: 'https://crashreports.ark.org/index.php/vin' },
  arCrashFees: { label: 'Arkansas State Police — crash records and their fees', href: 'https://dps.arkansas.gov/law-enforcement/arkansas-state-police/services-programs/crash-records/' },
  gaCrashes: { label: 'Georgia DOT — how to buy a crash report (PDF)', href: 'https://www.dot.ga.gov/DriveSmart/Data/Documents/Crash%20Reports%20and%20Forms/HowToBuyCrashReports.pdf' },
  vaInquiry: { label: 'Virginia DMV — Prospective Purchaser Inquiry, its records on a used car', href: 'https://www.dmv.virginia.gov/records/ppi' },
  nhtsaAirBagBan: { label: 'NHTSA — ban on the sale and import of these inflators (April 2026)', href: 'https://www.nhtsa.gov/press-releases/banning-sale-import-deadly-air-bag-inflators' },
} as const;
