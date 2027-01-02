// What public agencies call our models, where the name differs, and names that start like a model's but belong to another car. For
// fetch-model-nhtsa.mjs (NHTSA's recalls, complaints and ratings) and fetch-model-mileage.mjs (New York's inspections), so that both
// count the same versions of a model. Spaces and hyphens matter to the first script and not to the second.

// Other NHTSA names for a model that it lists under a different spelling. A
// one-letter Mercedes alias takes trims: "C 300", "C43", "E 450 4MATIC", "G63".
export const ALIASES = {
  'toyota:Land Cruiser': ['LANDCRUISER'],
  'honda:Crosstour': ['ACCORD CROSSTOUR'], // its name until 2011
  'lexus:CT 200h': ['CT'],
  'ford:C-Max': ['CMAX'],
  'ford:Mustang Mach-E': ['MUSTANG MACH E', 'MACH-E'],
  'ford:Transit': ['E-TRANSIT'],
  'chevrolet:Bolt EV': ['BOLT'],
  'chevrolet:Captiva Sport': ['CAPTIVA'],
  'dodge:Grand Caravan': ['CARAVAN'],
  'chrysler:Town & Country': ['TOWN AND COUNTRY'],
  'mercedes-benz:M-Class': ['ML', 'ML-CLASS'],
  'volkswagen:Beetle': ['NEW BEETLE'],
  'land-rover:Range Rover Evoque': ['EVOQUE'],
  // The older body, sold next to the new one in 2019.
  'chevrolet:Silverado 1500': ['SILVERADO LD 1500'],
  'gmc:Sierra 1500': ['SIERRA LIMITED 1500'],
  'chevrolet:Silverado 2500': ['SILVERADO HD'],
  'gmc:Sierra 2500': ['SIERRA HD'],
  'bmw:3 Series': ['3-SERIES', 'ACTIVE HYBRID 3', 'ACTIVEHYBRID 3'],
  'bmw:5 Series': ['5-SERIES', 'ACTIVE HYBRID 535I', 'ACTIVEHYBRID 5'],
  'bmw:7 Series': ['7-SERIES', 'ACTIVE HYBRID 7', 'ACTIVEHYBRID 7', 'ACTIVE HYBRID 750I', 'ACTIVE HYBRID 750LI', 'ALPINA B7', 'B7'],
  'bmw:X6': ['ACTIVE HYBRID X6'],
  'mazda:MX-5 Miata': ['MX-5', 'MX-5/ MIATA', '!MX-5'],
  'mazda:Mazda3': ['MAZDASPEED3'],
  'subaru:Crosstrek': ['XV CROSSTREK'],
  'subaru:WRX': ['IMPREZA WRX', 'IMPREZA WRX/STI'], // a version of the Impreza until 2014, then a model of its own
  'porsche:718 Cayman': ['CAYMAN', '718 GT4'],
  'porsche:718 Boxster': ['BOXSTER', '718 SPYDER'],
  'audi:RS6': ['RS 6'],
  'mercedes-benz:C-Class': ['C'],
  'mercedes-benz:E-Class': ['E'],
  'mercedes-benz:S-Class': ['S'],
  'mercedes-benz:G-Class': ['G'],
  'mercedes-benz:A-Class': ['A'],
  'mercedes-benz:GL-Class': ['GL'],
  'mercedes-benz:AMG GT': ['GT'],
  'mercedes-benz:Sprinter': ['ESPRINTER'],
  'volkswagen:ID.4': ['ID 4'],
  'jaguar:XJ': ['XJL', 'XJR'],
  // NHTSA's catalogue says "GOLF GTI" and "JETTA GLI", its recall lists only "GTI" and "GLI".
  'volkswagen:Golf': ['GTI', 'E-GOLF', 'EGOLF', 'ALLTRACK'],
  'volkswagen:Jetta': ['GLI'],
  // The recall lists file the Hardtop and the Convertible as "COOPER", the ratings and complaints by body style.
  'mini:Cooper': ['HARDTOP', 'CONVERTIBLE', 'JCW', 'JOHN COOPER WORKS'],
  'fiat:500e': ['500 BEV'],
  'fiat:124 Spider': ['SPIDER'],
  'mini:Clubman': ['COOPER CLUBMAN', 'COOPER S CLUBMAN', 'JCW CLUBMAN'],
  'mini:Countryman': ['COOPER COUNTRYMAN', 'COOPER S COUNTRYMAN', 'JCW COUNTRYMAN'],
};
// Prefixes NHTSA sometimes puts before a model name ("RAM 1500 CREW CAB", "AUDI Q5", "AMG C43",
// "NEW RANGE ROVER"); the make's own name is always stripped, and so is NHTSA's note "redundant": more than half
// of the complaints about the 2021 and 2022 Sienna stand only under "redundant SIENNA".
export const PREFIXES = { 'mercedes-benz': ['MERCEDES-AMG', 'AMG'], 'land-rover': ['NEW'], genesis: ['ELECTRIFIED'] };
// Never counted for any model: police-only versions sold to agencies.
export const EXCLUDE_ALL = ['POLICE', 'PURSUIT', 'INTERCEPT'];
// Separately sold vehicles whose NHTSA name starts with (or contains) a
// model's name — not versions of it. Matched as substrings of the name with
// spaces and hyphens ignored, since NHTSA's data sets spell names differently
// ("MUSTANG MACH-E" in the catalogue, "MUSTANG MACH E" in recall records).
export const NOT_VARIANT_OF = {
  'ford:Mustang': ['MACH'], // the recall data writes "MUSTANG MACH E"
  'ford:Bronco': ['BRONCO SPORT'],
  'ford:Explorer': ['SPORT TRAC'], // a pickup, until 2010
  'nissan:Rogue': ['ROGUE SPORT'],
  'toyota:Corolla': ['COROLLA CROSS', 'MATRIX'],
  'honda:Accord': ['CROSSTOUR'],
  'subaru:Impreza': ['WRX'],
  'toyota:Prius': ['PRIUS C', 'PRIUS V'],
  'hyundai:Ioniq': ['IONIQ 5', 'IONIQ 6'],
  'hyundai:Genesis': ['G70', 'G80', 'G90', 'GV'], // the brand's cars, filed under Hyundai at first
  'chevrolet:Equinox': ['EQUINOX EV'],
  'chevrolet:Blazer': ['BLAZER EV'],
  'chevrolet:Bolt EV': ['BOLT EUV'],
  'land-rover:Range Rover': ['EVOQUE'],
  'land-rover:Discovery': ['DISCOVERY SPORT'],
  'volkswagen:Atlas': ['ATLAS CROSS SPORT'],
  'audi:e-tron': ['E-TRON GT'],
  'audi:Q8': ['E-TRON'],
  'jeep:Wagoneer': ['WAGONEER S'],
  'ram:1500': ['PROMASTER'],
  'ram:2500': ['PROMASTER'],
  'ram:3500': ['PROMASTER'],
  'mercedes-benz:S-Class': ['MAYBACH'],
  'mini:Cooper': ['CLUBMAN', 'COUNTRYMAN', 'PACEMAN'],
  'fiat:500': ['500X', '500L', '500E', '500 BEV'],
};
