import { identifierProblem, isValidIsoDate, registrationProblem } from '../evidence-input.ts';
import { VEHICLE_FAMILIES } from '../vehicles.ts';
import type { ManualCaseInput } from '../case-types.ts';

/** Only values displayed for review can travel back from the reader. */
export const EXTRACTION_FIELDS = [
  'challanNumber',
  'issueDate',
  'recordPlate',
  'photoPlate',
  'rcPlate',
  'photoFamily',
  'rcFamily',
] as const satisfies readonly (keyof ManualCaseInput)[];

type Field = (typeof EXTRACTION_FIELDS)[number];
export type Extraction = Required<Pick<ManualCaseInput, Field>>;

const families: ReadonlySet<string> = new Set(VEHICLE_FAMILIES);

function validEntry(field: Field, entry: unknown): entry is string | null {
  if (entry === null) return true;
  if (typeof entry !== 'string') return false;
  if (field === 'issueDate') return isValidIsoDate(entry);
  if (field === 'photoFamily' || field === 'rcFamily') return families.has(entry);
  if (field === 'challanNumber') return !identifierProblem(entry);
  return !registrationProblem(entry);
}

/** Check the same contract on both sides of the route, without loading provider code in the UI. */
export function validatedExtraction(value: unknown): Extraction | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (Object.keys(value).length !== EXTRACTION_FIELDS.length) return null;
  const record = value as Record<string, unknown>;
  for (const key of EXTRACTION_FIELDS) {
    if (!Object.hasOwn(record, key) || !validEntry(key, record[key])) return null;
  }
  return record as Extraction;
}
