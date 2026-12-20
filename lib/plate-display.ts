import { bi, type Bilingual } from './i18n.ts';
import { plateKeys, type DemoCase, type Finding } from './case-types.ts';
import { factLimit, normaliseRegistration, readRegistration, unsafeText } from './evidence-input.ts';

export function maskIdentifier(value: string): string {
  const identifier = Array.from(value.normalize('NFKC')).filter((char) => /[\p{L}\p{N}]/u.test(char));
  // Never expose the entire value, including when separators pad a short code.
  if (identifier.length < 10) return '••••';
  return `${identifier.slice(0, 2).join('')}••••${identifier.slice(-4).join('')}`;
}

/** Preserve the general text helper for callers displaying previously composed text. */
export function redactCaseText(value: string, caseFile: DemoCase): string {
  const identifiers = [
    ...caseFile.challanNumber.split(' / '),
    ...caseFile.facts
      .filter((fact) => /plate|^(challan|capture)[AB]$/iu.test(fact.key))
      .map((fact) => fact.value),
  ]
    .map((entry) => entry.trim())
    .filter(Boolean);
  return [...new Set(identifiers)]
    .sort((left, right) => right.length - left.length)
    .reduce((text, identifier) => text.replaceAll(identifier, () => maskIdentifier(identifier)), value);
}

/** Align optional leading zeros without inserting a digit into a source reading.
 * A centered dot marks an alignment column. Source values remain unchanged. */
export function plateComparison(caseFile: DemoCase) {
  const readings = plateKeys.map((key) => {
    const raw = caseFile.facts.find((fact) => fact.key === key)?.value ?? '';
    const limit = factLimit(key);
    const safe = !unsafeText(raw, limit) && /^[A-Za-z0-9 -]*$/u.test(raw.normalize('NFKC'));
    const mark = safe ? normaliseRegistration(raw) : '';
    return mark.length > limit
      ? { mark: '', plate: null }
      : { mark, plate: safe ? readRegistration(raw) : null };
  });
  const alignDistrict = readings.some(({ plate }) => plate?.districtWidth === 2);
  // Never infer a short serial's missing digits from another, different mark.
  const alignSerial =
    readings.some(({ plate }) => plate?.serialWidth === 4) &&
    readings.every(({ plate }) => plate?.key === readings[0].plate?.key);
  const values = readings.map(({ mark, plate }) => {
    let value = mark;
    if (alignDistrict && plate?.districtWidth === 1) value = mark.slice(0, 2) + '·' + mark.slice(2);
    if (alignSerial && plate?.shortSerial && plate.serialWidth) {
      const start = value.length - plate.serialWidth;
      value = value.slice(0, start) + '·'.repeat(4 - plate.serialWidth) + value.slice(start);
    }
    return value;
  });
  const length = Math.max(...values.map((value) => value.length));
  const columns = values.map((value) => value.replaceAll('·', '0'));
  // A missing letter shifts all later columns. Do not present the whole
  // shifted suffix as a series of individual disagreements.
  const differences = values.every((value) => value.length === length)
    ? Array.from({ length }, (_, index) => index).filter((index) =>
        columns.some((value) => value[index] !== columns[0][index]),
      )
    : [];
  return { values, length, differences };
}

/** A mask can hide the only differing letter. Describe the comparison without publishing it. */
export function maskedClaim(finding: Finding, caseFile: DemoCase): Bilingual {
  // These two rules contain only static wording or names from the closed family list.
  if (finding.rule === 'VEHICLE_FAMILY_CONFLICT' || finding.rule === 'EXACT_DUPLICATE_EVENT') {
    return finding.neutralClaim;
  }
  if (finding.rule !== 'REGISTRATION_MARK_CONFLICT') {
    return bi('Details withheld in the masked summary.', 'इस सार में निजी विवरण छिपाए गए हैं।');
  }
  const { values, differences } = plateComparison(caseFile);
  if (values[1].length === values[2].length && differences.length) {
    const position = differences[0] + 1;
    if (values.some((value) => value.includes('·')))
      return bi(
        `The challan and vehicle record agree. After aligning leading zeros, the photo first differs at position ${position}.`,
        `चालान और वाहन रिकॉर्ड का नंबर मेल खाता है। शुरुआत के शून्य मिलाने पर फ़ोटो में पहला अंतर स्थान ${position} पर है।`,
      );
    return bi(
      `The challan and vehicle record agree. Ignoring spaces and hyphens, the photo first differs from the vehicle record at position ${position}.`,
      `चालान और वाहन रिकॉर्ड का नंबर मेल खाता है। खाली जगह और हाइफ़न हटाने पर फ़ोटो और वाहन रिकॉर्ड में पहला अंतर स्थान ${position} पर है।`,
    );
  }
  if (values.some((value) => value.includes('·')))
    return bi(
      'The challan and vehicle record agree. After aligning leading zeros, the photo reading differs in length.',
      'चालान और वाहन रिकॉर्ड का नंबर मेल खाता है। शुरुआत के शून्य मिलाने पर फ़ोटो के नंबर की लंबाई अलग है।',
    );
  return bi(
    'The challan and vehicle record agree. The registration in the photo differs in length.',
    'चालान और वाहन रिकॉर्ड का नंबर मेल खाता है। फ़ोटो में दिख रहे नंबर की लंबाई अलग है।',
  );
}
