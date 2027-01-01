// NHTSA's component categories in plain words, for fetch-model-nhtsa.mjs (recalls and
// complaints on the model pages). Related categories share one name. A category that isn't
// here keeps NHTSA's name, and the script lists it in its warnings: add it.
const PLAIN = {
  'ELECTRICAL SYSTEM': 'Electrical system',
  'BACK OVER PREVENTION': 'Rearview camera',
  'POWER TRAIN': 'Powertrain',
  'AIR BAGS': 'Air bags',
  'SEAT BELTS': 'Seat belts',
  'EXTERIOR LIGHTING': 'Lights',
  'FUEL SYSTEM, GASOLINE': 'Fuel system', 'FUEL SYSTEM, DIESEL': 'Fuel system', 'FUEL SYSTEM, OTHER': 'Fuel system',
  STRUCTURE: 'Body and structure',
  'SERVICE BRAKES, HYDRAULIC': 'Brakes', 'SERVICE BRAKES, AIR': 'Brakes', 'SERVICE BRAKES, ELECTRIC': 'Brakes', 'SERVICE BRAKES': 'Brakes', 'PARKING BRAKE': 'Brakes',
  STEERING: 'Steering',
  SEATS: 'Seats',
  'ENGINE AND ENGINE COOLING': 'Engine and cooling system', ENGINE: 'Engine and cooling system',
  VISIBILITY: 'Windshield, wipers and mirrors', 'VISIBILITY/WIPER': 'Windshield, wipers and mirrors',
  SUSPENSION: 'Suspension',
  EQUIPMENT: 'Labels and equipment', 'EQUIPMENT ADAPTIVE/MOBILITY': 'Labels and equipment',
  TIRES: 'Tires and wheels', WHEELS: 'Tires and wheels',
  'LATCHES/LOCKS/LINKAGES': 'Door latches and locks',
  'FORWARD COLLISION AVOIDANCE': 'Driver-assistance systems', 'LANE DEPARTURE': 'Driver-assistance systems',
  'ELECTRONIC STABILITY CONTROL (ESC)': 'Stability control', 'ELECTRONIC STABILITY CONTROL': 'Stability control', 'TRACTION CONTROL SYSTEM': 'Stability control',
  'VEHICLE SPEED CONTROL': 'Accelerator and cruise control',
  'TRAILER HITCHES': 'Trailer hitches',
  'CHILD SEAT': 'Child-seat anchors',
  COMMUNICATION: 'Emergency call system',
  'HYBRID PROPULSION SYSTEM': 'Hybrid system',
  'INTERIOR LIGHTING': 'Interior lights',
};
// Owners' complaints use one category for fuel systems and electric drives.
const COMPLAINTS = {
  'FUEL/PROPULSION SYSTEM': 'Fuel or propulsion system', 'FUEL SYSTEM, GASOLINE': 'Fuel or propulsion system',
  'FUEL SYSTEM, DIESEL': 'Fuel or propulsion system', 'FUEL SYSTEM, OTHER': 'Fuel or propulsion system',
  EQUIPMENT: 'Equipment and accessories',
  COMMUNICATION: 'Communication systems', COMMUNICATIONS: 'Communication systems',
  // Owners file every window here: 385 of the 399 such complaints about the 2023 Honda HR-V are about its rear window.
  VISIBILITY: 'Windshield, windows and wipers', 'VISIBILITY/WIPER': 'Windshield, windows and wipers',
  FIRERELATED: 'Fire', ROLLOVER: 'Rollover',
  'CHILD SEAT': 'Child seats',
};
// "Carry Handle, Shell, Base": parts of a child seat; some owners file those complaints under the car.
const CHILD_SEAT = /^(carry handle|shell|base|tether|lower anchor|chest clip|buckle|harness|insert|padding|i suspect the car seat)\b/i;

export const unknownParts = new Set();
const plain = (component, own = {}) => {
  const top = String(component).split(/[:;]/)[0].trim().toUpperCase();
  if (!top || top === 'UNKNOWN OR OTHER') return ''; // the pages say "Part not listed"
  const name = own[top] || PLAIN[top];
  if (!name) unknownParts.add(top);
  return name || top[0] + top.slice(1).toLowerCase();
};
// NHTSA's recall group "visibility" holds very different parts: these get a name of their own.
const VISIBILITY = [
  [/POWER WINDOW/, 'Power windows'],
  [/DEFROSTER/, 'Heating and defroster'],
  [/\bROOF\b/, 'Sunroof'],
  [/^VISIBILITY:GLASS/, 'Window glass'],
];
/** "ELECTRICAL SYSTEM:SOFTWARE" → "Electrical system", "VISIBILITY:SUN/MOON ROOF ASSEMBLY" → "Sunroof". */
export const recallPart = (component) => {
  const c = String(component).toUpperCase();
  const own = c.startsWith('VISIBILITY') && VISIBILITY.find(([re]) => re.test(c));
  return own ? own[1] : plain(component);
};
/** One category of a complaint. */
export const complaintPart = (component) => (CHILD_SEAT.test(component) ? 'Child seats' : plain(component, COMPLAINTS));
