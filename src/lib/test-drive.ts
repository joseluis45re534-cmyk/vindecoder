// What a buyer can look at without tools, per part that owners complain about (part names: scripts/nhtsa-parts.mjs).
// General advice, no figures. The model and brand pages show it for the parts their own complaints name most.
const TIPS: Record<string, string> = {
  'Electrical system': 'Try every switch, window, light and screen, and look for warning lights that stay on.',
  'Engine and cooling system': 'Start the engine cold, listen for knocking, and look for smoke, leaks or a rising temperature.',
  Powertrain: 'Drive in town and on the highway: the car should shift and pull away smoothly, without jerks or delays.',
  'Driver-assistance systems': 'Try the lane, cruise and parking aids where it is safe, and ask if the windshield or a bumper was replaced.',
  Brakes: 'Brake firmly on an empty road: the car should stop in a straight line, without shaking or grinding.',
  'Fuel or propulsion system': 'Accelerate hard once: there should be no hesitation, loss of power or warning message.',
  Steering: 'The wheel should turn smoothly and without noise, and the car should run straight on a flat road.',
  'Body and structure': 'Look for uneven gaps, different shades of paint, rust, and water in the trunk or under the carpets.',
  'Air bags': 'The air bag light should come on with the ignition and go out after a few seconds.',
  'Windshield, windows and wipers': 'Look for cracks and chips in the windshield and all windows, and try the wipers, the washers and the mirrors.',
  'Accelerator and cruise control': 'Speed up, slow down and use the cruise control: the car should do only what you ask of it.',
  'Rearview camera': 'Shift into reverse several times: the picture should come up at once, and clearly, each time.',
  Lights: 'Switch on every light, walk around the car, and have someone press the brake pedal.',
  'Tires and wheels': 'All four tires should match and be worn evenly; uneven wear can point to a suspension problem.',
  Suspension: 'Drive over a rough road and listen for clunks, and see if the car stands level.',
  'Seat belts': 'Pull each belt out with a jerk: it should lock, and then roll back by itself.',
  Seats: 'Move every seat through all its positions, and see that it locks in place.',
  'Stability control': 'Its warning light should come on with the ignition and then go out.',
};

/** The first three of these parts that have a tip. */
export const testDriveTips = <T extends { part: string }>(parts: readonly T[]) =>
  parts.filter((p) => TIPS[p.part]).slice(0, 3).map((p) => ({ ...p, tip: TIPS[p.part] }));
