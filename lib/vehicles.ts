import type { Language } from './i18n.ts';

export const VEHICLE_FAMILIES = [
  'Two-wheeler',
  'Passenger car',
  'Goods vehicle',
  'Bus',
  'Three-wheeler',
  'Other',
  'Unknown',
] as const;

/**
 * Broad vehicle families and colours are closed sets used as canonical values by
 * the comparison rules, so they are stored in English and only *displayed* in
 * the reader's language. Translating the stored value would break the rules;
 * leaving it untranslated on screen would strand a Hindi reader.
 */
const vehicleFamilies: Record<(typeof VEHICLE_FAMILIES)[number], string> = {
  'Two-wheeler': 'दोपहिया',
  'Passenger car': 'कार',
  'Goods vehicle': 'माल वाहन',
  Bus: 'बस',
  'Three-wheeler': 'तिपहिया',
  Other: 'अन्य',
  Unknown: 'अज्ञात',
};

const colours: Record<string, string> = {
  Blue: 'नीला',
  Black: 'काला',
  White: 'सफ़ेद',
  Red: 'लाल',
  Silver: 'सिल्वर',
  Grey: 'स्लेटी',
  Gray: 'स्लेटी',
  Green: 'हरा',
  Yellow: 'पीला',
  Orange: 'नारंगी',
  Brown: 'भूरा',
};

export function vehicleFamilyHindi(value: string): string {
  return vehicleFamilyLabel(value, 'hi');
}

/** Display-only label for a canonical vehicle-family value. */
export function vehicleFamilyLabel(value: string, language: Language): string {
  if (language === 'en') return value;
  return Object.hasOwn(vehicleFamilies, value)
    ? vehicleFamilies[value as keyof typeof vehicleFamilies]
    : value;
}

/** Display-only label for a canonical colour value. */
export function colourLabel(value: string, language: Language): string {
  if (language === 'en') return value;
  return Object.hasOwn(colours, value) ? colours[value] : value;
}
