// NMVTIS title-brand codes: the name we print, what the brand means and how serious it is.
// Names and meanings follow the brand list that comes with every NMVTIS answer. That list
// arrives with stray quotation marks, and a few names are cut at a hyphen ("Prior Non-"), so
// the readable text is kept here. A code that is missing here prints as the provider sent it.

export interface BrandMeaning {
  name: string;
  about: string;
  /** clear = not a problem; warn = worth knowing (how the car was used); bad = the rest. */
  tone: 'clear' | 'warn' | 'bad';
}

const bad = (name: string, about: string): BrandMeaning => ({ name, about, tone: 'bad' });
const warn = (name: string, about: string): BrandMeaning => ({ name, about, tone: 'warn' });
const clear = (name: string, about: string): BrandMeaning => ({ name, about, tone: 'clear' });

export const NMVTIS_BRANDS: Record<string, BrandMeaning> = {
  '00': clear('Clear', 'No brand exists for the vehicle.'),
  '01': bad('Flood damage', 'The vehicle was damaged by a freshwater flood, or it is unknown whether the water was fresh or salt.'),
  '02': bad('Fire damage', 'The vehicle was damaged by fire.'),
  '03': bad('Hail damage', 'The vehicle was damaged by hail.'),
  '04': bad('Salt water damage', 'The vehicle was damaged by a saltwater flood.'),
  '05': bad('Vandalism', 'The vehicle was damaged by vandals.'),
  '06': bad('Kit', 'The vehicle was built by combining a chassis with a frame, engine and body parts of other vehicles. The VIN on the chassis is used as the vehicle’s VIN.'),
  '07': bad('Dismantled', 'The vehicle can only be sold as parts and cannot be legally driven.'),
  '08': bad('Junk', 'The vehicle cannot be operated safely on roads and has no resale value except as a source of parts or scrap, or its owner has irreversibly designated it as such. It shall never be titled or registered again. Also known as non-repairable, scrapped or destroyed.'),
  '09': bad('Rebuilt', 'The vehicle was previously branded “salvage” and has passed anti-theft and safety inspections, or other procedures of the state, to make sure it was rebuilt to required standards.'),
  '10': bad('Reconstructed', 'The vehicle has been permanently altered from its original construction by removing, adding or substituting major components.'),
  '11': bad('Salvage', 'The vehicle was wrecked, destroyed or damaged to the extent that repairing it would cost more than a percentage of its retail value set by the state. The brand also covers vehicles an insurer took over in a damage settlement, vehicles whose owner asked for a salvage title, and vehicles where the state cannot tell the reason.'),
  '12': warn('Test vehicle', 'The vehicle was built and kept by the manufacturer for testing.'),
  '13': warn('Refurbished', 'The vehicle was modified by installing a new cab and chassis for the existing coach, which was renovated.'),
  '14': bad('Collision', 'The vehicle was damaged by a collision.'),
  '15': bad('Prior salvage', 'An older code for a vehicle that was salvage before. It was replaced by the code for “Rebuilt”.'),
  '16': bad('Salvage retention', 'The vehicle is branded salvage and is kept by the owner.'),
  '17': warn('Prior taxi', 'The vehicle was previously registered as a taxi.'),
  '18': warn('Prior police', 'The vehicle was previously registered as a police vehicle.'),
  '19': warn('Original taxi', 'The vehicle is currently registered as a taxi.'),
  '20': warn('Original police', 'The vehicle is currently registered as a police vehicle.'),
  '21': warn('Remanufactured', 'The vehicle was reconstructed by the manufacturer.'),
  '22': warn('Gray market', 'The vehicle was made for use outside the United States and was brought into the United States.'),
  '23': bad('Warranty return', 'The vehicle was returned to the manufacturer because of a breach in the warranty.'),
  '24': warn('Antique', 'The vehicle is over 50 years old.'),
  '25': warn('Classic', 'The vehicle is over 20 years old and meets other criteria of the state, such as its make and condition.'),
  '26': warn('Agricultural vehicle', 'The vehicle is mainly operated on private roads for agricultural purposes.'),
  '27': warn('Logging vehicle', 'The vehicle is mainly operated on private roads for logging purposes.'),
  '28': warn('Street rod', 'The vehicle was modified so that it no longer matches the manufacturer’s specifications, and the changes meet criteria of the state.'),
  '29': bad('Vehicle contains reissued VIN', 'The chassis VIN has been reissued: the same VIN is used again.'),
  '30': warn('Replica', 'The vehicle’s body was built to resemble another vehicle of a given year and manufacturer.'),
  '31': bad('Totaled', 'The vehicle was declared a total loss by a state, or by an insurer that must cover the loss or that takes possession of the vehicle or its title.'),
  '32': bad('Owner retained', 'The insurance company declared the vehicle a total loss, but the owner kept it.'),
  '33': warn('Bond posted', 'A bond was issued on the vehicle because its ownership could not be proven. The bond allows it to be sold and titled. This brand has not been valid since January 17, 2003.'),
  '34': warn('Memorandum copy', 'The title document is a facsimile and not the active (original or duplicate) title.'),
  '35': bad('Parts only', 'The vehicle may only be used for parts. This code was replaced by the code for “Dismantled”.'),
  '36': bad('Recovered theft', 'The vehicle was titled as salvage because of a theft. It has since been repaired and inspected, or has met other requirements of the state, and may be legally driven.'),
  '37': bad('Undisclosed lien', 'The vehicle came from a state that does not show lien holders on the title. This brand has not been valid since January 17, 2003.'),
  '38': bad('Prior owner retained', 'The vehicle was branded “owner retained” before and was then sold. The new owner’s title carries this brand.'),
  '39': bad('Non-conformity uncorrected', 'A defect that does not affect safety was reported by the manufacturer and remains uncorrected.'),
  '40': warn('Non-conformity corrected', 'A defect that does not affect safety was reported by the manufacturer and has been corrected.'),
  '41': bad('Safety defect uncorrected', 'A safety defect was reported by the manufacturer and remains uncorrected.'),
  '42': warn('Safety defect corrected', 'A safety defect was reported by the manufacturer and has been corrected.'),
  '43': bad('VIN replaced by a new state-assigned VIN', 'A title should not be issued for this VIN. The brand can be given to rebuilt vehicles.'),
  '45': bad('Gray market, not compliant', 'The vehicle was made for use outside the United States and was brought into the United States. It does not comply with the federal standards that apply.'),
  '46': warn('Gray market, compliant', 'The vehicle was made for use outside the United States and was brought into the United States. It complies with the federal standards that apply.'),
  '47': bad('Manufacturer buy back', 'The manufacturer bought the vehicle back under state rules such as a lemon law, for example because a major problem could not be repaired in a set number of attempts.'),
  '48': warn('Former rental', 'The vehicle was a rental before.'),
  '49': bad('Salvage: stolen', 'The vehicle is considered salvage because an insurance company took it over in a settlement for a theft.'),
  '50': bad('Salvage: other reasons', 'The vehicle is considered salvage for a reason other than damage or theft, such as abandonment.'),
  '51': bad('Disclosed damage', 'The vehicle was damaged to the extent that the state’s law requires the damage to be disclosed.'),
  '52': bad('Prior non-repairable, repaired', 'The vehicle had been declared non-repairable or not eligible for a title because of its damage. It was repaired and given a title that carries this brand.'),
  '53': bad('Crushed', 'The frame or chassis was crushed or destroyed, so that it cannot be used to build a vehicle.'),
  '54': bad('Inoperable vehicle', 'The vehicle is largely disassembled and unfit or unsafe for public roads. It has not been identified as junk or salvage, but it cannot be registered until it is roadworthy.'),
  '55': bad('Hazardous substance', 'The state determined that the vehicle was contaminated by a hazardous substance and is unsafe to use.'),
  '56': bad('Export only', 'A salvage or junk vehicle that is to be exported. It cannot be titled or registered again for use on roads in the United States.'),
  '68': clear('Odometer: actual mileage', 'The odometer shows the true mileage of the vehicle.'),
  '69': bad('Odometer: not actual mileage', 'The odometer reading is known to differ from the true mileage of the vehicle.'),
  '70': bad('Odometer: tampering verified', 'The odometer reading is known to differ from the true mileage because the odometer was tampered with.'),
  '71': warn('Odometer: exempt from disclosure', 'The vehicle may change owners without a statement of its mileage.'),
  '72': bad('Odometer: exceeds mechanical limits', 'The odometer shows less than the true mileage because it cannot display all the miles driven.'),
  '73': bad('Odometer: may be altered', 'The state has reason to believe that the reading is not the true mileage because the odometer was altered.'),
  '74': bad('Odometer: replaced', 'The odometer is not the one the vehicle was made with.'),
  '75': warn('Odometer: read at renewal', 'The odometer reading was recorded when the registration was renewed.'),
  '76': bad('Odometer: discrepancy', 'The state has reason to believe that the reading is not the true mileage, because of earlier readings on record.'),
  '77': bad('Call the title division', 'The state knows of a problem with the title record or the odometer reading that it cannot print on the title. Call its title office before you buy.'),
  '78': warn('Odometer: mechanical-limits brand corrected', 'Another state corrected the brand “exceeds mechanical limits”.'),
  '90': bad('Pending junk automobile (CARS)', 'The federal CARS trade-in program was processing an application that takes the vehicle off the road for good.'),
  '91': bad('Junk automobile (CARS)', 'Under the federal CARS trade-in program the vehicle may not be used on public roads and must be crushed or shredded.'),
};
