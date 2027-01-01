import { bi, type Bilingual } from './i18n.ts';

export function factLimit(key: string): number {
  if (['recordPlate', 'photoPlate', 'rcPlate'].includes(key)) return 32;
  return key.startsWith('event') ? 180 : 96;
}

export function unsafeText(value: string, limit: number): Bilingual | null {
  if (value.length > limit || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(value)) {
    return bi('Check the length and remove hidden characters.', 'लंबाई जाँचें और छिपे हुए अक्षर हटाएँ।');
  }
  return null;
}

function digits(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .replace(/[०-९]/gu, (digit) => String(digit.charCodeAt(0) - 0x0966));
}

export function normaliseIdentifier(value: string): string {
  return digits(value).replace(/\s+/gu, ' ').toUpperCase();
}

/** Formatting alone is insufficient to establish two distinct notice numbers. */
export function noticeKey(value: string): string {
  return normaliseIdentifier(value).replace(/[ ./:_-]/gu, '');
}

// Match complete field labels and absence statements only. Do not require a
// particular issuer's ID format, or reject a real code such as PHOTO-0814.
const headings = new Set([
  'ID',
  'IDENTIFIER',
  'CAPTUREID',
  'IMAGEID',
  'PHOTOID',
  'PHOTOGRAPHID',
  'PICTUREID',
  'CAPTURENUMBER',
  'IMAGENUMBER',
  'PHOTONUMBER',
  'CAPTURENO',
  'IMAGENO',
  'PHOTONO',
  'CHALLANNO',
  'CHALLANNUMBER',
  'CHALLANID',
  'ECHALLANNO',
  'ECHALLANNUMBER',
  'ECHALLANID',
  'NOTICENO',
  'NOTICENUMBER',
  'NOTICEID',
  'CAMERACODE',
  'CAMERAID',
  'LOCATIONCODE',
  'आईडी',
  'पहचान',
  'कैप्चरआईडी',
  'इमेजआईडी',
  'फोटोआईडी',
  'छविआईडी',
  'चित्रआईडी',
  'कैप्चरपहचान',
  'छविपहचान',
  'फोटोपहचान',
  'कैप्चरनंबर',
  'फोटोनंबर',
  'कैमराकोड',
  'स्थानकोड',
  'चालाननंबर',
  'चालाननं',
  'चालानसंख्या',
  'चालानसं',
  'चालानआईडी',
  'नोटिसनंबर',
  'नोटिससंख्या',
  'NO',
  'NUMBER',
  'CODE',
  'CHALLAN',
  'ECHALLAN',
  'NOTICE',
  'नं',
  'नंबर',
  'संख्या',
  'कोड',
  'चालान',
  'नोटिस',
  'ईचालान',
  'ईचालाननंबर',
]);
const fieldLabels = new Set([
  ...headings,
  'CAPTURE',
  'IMAGE',
  'PHOTO',
  'PHOTOGRAPH',
  'PICTURE',
  'CAMERA',
  'LOCATION',
  'कैप्चर',
  'फोटो',
  'छवि',
  'कैमरा',
  'तस्वीर',
  'चित्र',
  'इमेज',
]);
const absenceWords = new Set([
  'NOT',
  'MISSING',
  'UNREADABLE',
  'UNAVAILABLE',
  'UNKNOWN',
  'ABSENT',
  'UNCLEAR',
  'ILLEGIBLE',
  'नहीं',
  'नही',
  'नहिं',
  'नहि',
  'अस्पष्ट',
  'अज्ञात',
  'अनुपलब्ध',
]);

const missingCodes = new Set([
  'NA',
  'NIL',
  'NONE',
  'NO',
  'NULL',
  'UNKNOWN',
  'UNAVAILABLE',
  'NOTAPPLICABLE',
  'NOTAVAILABLE',
  'NOTKNOWN',
  'MISSING',
  'ABSENT',
  'NOTPRINTED',
  'NOTVISIBLE',
  'NOTSHOWN',
  'NOTPRESENT',
  'NOTPROVIDED',
  'NOTFOUND',
  'NOTGIVEN',
  'NOTMENTIONED',
  'NOTLISTED',
  'NOTDISPLAYED',
  'UNREADABLE',
  'UNCLEAR',
  'NOTREADABLE',
  'ILLEGIBLE',
  'BLANK',
  'NOTCLEAR',
  'NOTTHERE',
  'अज्ञात',
  'नहीं',
  'उपलब्धनहीं',
  'मौजूदनहीं',
  'पतानहीं',
  'अस्पष्ट',
  'लागूनहीं',
  'नहींमिला',
  'नहींमिली',
  'नहींदिया',
  'नहींदी',
  'दर्जनहीं',
  'नहींदिखता',
  'नहींदिखती',
  'नहींदिखरहा',
  'नहींदिखरही',
  'दिखाईनहींदेता',
  'दिखाईनहींदेती',
  'नहींदिखाया',
  'नहींदिखाई',
  'नहींदियागया',
  'नहींदीगई',
  'दियानहींगया',
  'साफनहीं',
  'स्पष्टनहीं',
  'छपानहीं',
  'नहींछपा',
  'खाली',
  'अनुपलब्ध',
  'नहींलिखा',
  'नहींलिखी',
  'लिखानहीं',
  'लिखीनहीं',
  'नहींलिखागया',
  'नहींलिखीगई',
]);

// Spelling variants are interchangeable for detecting labels only. Retain
// the actual letters and marks when comparing the two printed identifiers.
function wording(code: string): string {
  return noticeKey(code)
    .replaceAll('\u093c', '')
    .replaceAll('आइडी', 'आईडी')
    .replaceAll('नम्बर', 'नंबर')
    .replace(/नही(?!ं)/gu, 'नहीं');
}

function codePlaceholder(code: string): boolean {
  // Check word boundaries so variants like “कोई आईडी नहीं है” and “not on
  // challan” are caught without treating NOIDA or NOTTING as negative words.
  const tokens = code.split(/[ ./:_-]+/u);
  if (tokens.some((token) => absenceWords.has(token))) return true;
  const phrase = wording(code).replace(/(?:हैं?|था|थे|थीं?)$/u, '');
  if (missingCodes.has(phrase) || fieldLabels.has(phrase)) return true;
  const withoutNo = phrase
    .replace(/^NO/u, '')
    .replace(/(?:AVAILABLE|PROVIDED|GIVEN|SHOWN|PRINTED|VISIBLE|FOUND|MENTIONED)$/u, '');
  if (phrase.startsWith('NO') && fieldLabels.has(withoutNo)) return true;
  for (const label of fieldLabels) {
    if (phrase.startsWith(label) && missingCodes.has(phrase.slice(label.length).replace(/^IS/u, '')))
      return true;
    if (phrase.endsWith(label) && missingCodes.has(phrase.slice(0, -label.length))) return true;
  }
  // A pasted heading must not turn one notice into two. Ask the user to
  // recopy just the number, instead of silently changing either source.
  for (const separator of code.matchAll(/[ .:]/gu)) {
    const prefix = wording(code.slice(0, separator.index));
    if (headings.has(prefix) || (separator[0] === ':' && fieldLabels.has(prefix))) return true;
  }
  return false;
}

function usableCode(value: string): boolean {
  const code = normaliseIdentifier(value);
  const key = noticeKey(code);
  return (
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ./:_-]*$/u.test(code) &&
    !code.includes('://') &&
    !code.startsWith('WWW.') &&
    !codePlaceholder(code) &&
    !/^(?:X+|0+)$/u.test(key) &&
    !/X{3,}/u.test(key)
  );
}

export function identifierProblem(value: string): Bilingual | null {
  const unsafe = unsafeText(value, factLimit('challanA'));
  if (unsafe) return unsafe;
  if (!usableCode(value) || noticeKey(value).length < 2) {
    return bi(
      'Enter the complete printed ID without its label. If it is missing or unreadable, mark the source unclear.',
      'बिना शीर्षक के पूरा छपा पहचान नंबर भरें। नंबर न मिले या पढ़ न सकें तो स्रोत को अस्पष्ट चिह्नित करें।',
    );
  }
  return null;
}

export function normaliseRegistration(value: string): string {
  return value.normalize('NFKC').toUpperCase().replace(/[\s-]/gu, '');
}

interface Registration {
  key: string;
  shortSerial: boolean;
  districtWidth?: number;
  serialWidth?: number;
}

/**
 * These are input shapes for comparison only. No registry check is performed.
 * Keep the entered characters for display. Compare numeric padding separately
 * so that a missing zero by itself never creates an allegation.
 */
export function readRegistration(value: string): Registration | null {
  if (unsafeText(value, factLimit('photoPlate')) || !/^[A-Za-z0-9 -]+$/u.test(value.normalize('NFKC'))) {
    return null;
  }
  const mark = normaliseRegistration(value);
  if (/^\d{2}BH(?!0000)\d{4}[A-Z]{1,2}$/u.test(mark)) return { key: mark, shortSerial: false };
  // Without a series separator, the area/serial split is unambiguous only at 2 + 4 digits.
  if (/^[A-Z]{2}\d{2}(?!0000)\d{4}$/u.test(mark) && !mark.startsWith('XX')) {
    return { key: mark, shortSerial: false, districtWidth: 2, serialWidth: 4 };
  }
  const parts = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/u.exec(mark);
  if (!parts) return null;
  const [, prefix, district, series, serial] = parts;
  if (prefix === 'XX' || series === 'XXX' || /^0+$/u.test(serial)) return null;
  return {
    key: prefix + district.padStart(2, '0') + series + serial.padStart(4, '0'),
    shortSerial: serial.length < 4,
    districtWidth: district.length,
    serialWidth: serial.length,
  };
}

function missingSpan(a: string, b: string): boolean {
  if (a.length === b.length) return false;
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  let prefix = 0;
  while (prefix < shorter.length && shorter[prefix] === longer[prefix]) prefix++;
  return longer.endsWith(shorter.slice(prefix));
}

/** Check both forms. A district zero can hide a dropped series letter, and
 * padding alone can hide a missing digit in the district itself. */
export function possibleOmission(first: string, second: string): boolean {
  const a = readRegistration(first);
  const b = readRegistration(second);
  if (!a || !b || a.key === b.key) return false;
  return (
    missingSpan(normaliseRegistration(first), normaliseRegistration(second)) || missingSpan(a.key, b.key)
  );
}

export function registrationProblem(value: string): Bilingual | null {
  if (readRegistration(value)) return null;
  return bi(
    'Enter the complete registration, including letters and digits. For an unreadable or unsupported format, mark the source unclear.',
    'अक्षरों और अंकों सहित पूरा पंजीकरण नंबर भरें। नंबर पढ़ न सकें या इस प्रारूप की जाँच संभव न हो तो स्रोत को अस्पष्ट चिह्नित करें।',
  );
}

export function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || date.startsWith('0000-')) return false;
  const value = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(value.getTime()) && value.toISOString().slice(0, 10) === date;
}

export interface EventFields {
  date: string;
  time: string;
  camera: string;
  amount: string;
}

/** Preserve blank and unfinished inputs while the review form edits one field at a time. */
export function formatEvent({ date, time, camera, amount }: EventFields): string {
  if (!date && !time && !camera && !amount) return '';
  // A pasted separator is part of an invalid draft, never a new field.
  // Keep it in its original control so that editing one value cannot alter another.
  const fields = [date, time, camera, amount];
  if (fields.some((field) => field.includes('·'))) return JSON.stringify(fields);
  return [date, time, camera, amount ? `₹${amount.replace(/^₹/u, '')}` : ''].join(' · ');
}

export function parseEvent(value: string): EventFields {
  if (value.startsWith('["') && value.includes('·')) {
    try {
      const draft: unknown = JSON.parse(value);
      if (
        Array.isArray(draft) &&
        draft.length === 4 &&
        draft.every((field) => typeof field === 'string') &&
        draft.some((field) => field.includes('·'))
      ) {
        const [date, time, camera, amount] = draft;
        return { date, time, camera, amount };
      }
    } catch {
      // An unrecognised entry still needs the same field checks as a hand-written event.
    }
  }
  const fields = value.includes('·')
    ? value.split(/ ?· ?/u)
    : value.includes('|')
      ? value.split(/ ?\| ?/u)
      : (/^([^,]+),\s*([^,]+),\s*([^,]+),\s*(.*)$/u.exec(value)?.slice(1) ?? value.split(/,\s*/u));
  // The old three-part example contained a time, but no capture date.
  if (fields.length === 3 && /^\d{1,2}:/u.test(fields[0].trim())) fields.unshift('');
  if (fields.length < 4) return { date: '', time: '', camera: value, amount: '' };
  const [date, time] = fields;
  // In comma-separated input the last two parts may be a single grouped
  // amount. Keep it intact and ask for the camera in its own control.
  if (!value.includes('·') && !value.includes('|') && fields.length === 4) {
    const grouped = fields[2].trim() + ',' + fields[3].trim();
    if (amountKey(grouped)) return { date, time, camera: '', amount: grouped.replace(/^₹/u, '') };
  }
  const camera = fields.slice(2, -1).join(' · ');
  const amount = fields[fields.length - 1].replace(/^₹/u, '');
  return { date, time, camera, amount };
}

/** Compare paise as strings, without rounding a malformed or fractional input. */
function amountKey(value: string): string | null {
  const amount = digits(value).replace(/^(?:₹|INR|Rs\.?)\s*/iu, '');
  const match = /^(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.(\d{1,2}))?$/u.exec(amount);
  if (!match) return null;
  const paise = match[1].replaceAll(',', '') + (match[2] ?? '').padEnd(2, '0');
  return paise.replace(/^0+/u, '') || null;
}

const cameraLabel = /^(?:CAMERA|CAM|CCTV|LOCATION|कैमरा|कैमरे|सीसीटीवी|स्थान)?(?:ID|CODE|NUMBER|NO|आईडी|आइडी|कोड|नं|नंबर|नम्बर|संख्या|क्रमांक)?$/u;

function usableCamera(value: string): boolean {
  const code = normaliseIdentifier(value);
  if (!usableCode(code) || /\d\s*\/\s*-/u.test(code)) return false;
  // Strip labels only to check for a value. Compare the complete printed
  // codes below and keep punctuation inside identifiers such as CAM-RS-17A.
  const payload = code
    .replace(/[\p{L}\p{M}\p{N}]+/gu, (word) => cameraLabel.test(wording(word)) ? '' : word)
    .replace(/^[ ./:_-]+|[ ./:_-]+$/gu, '');
  if (!usableCode(payload) || payload === 'UNSPECIFIED') return false;
  // A complete date or clock reading is a different event field. Keep
  // prefixed identifiers such as CAM-12:34 distinct from a bare timestamp.
  if (!code.endsWith('-' + payload) &&
      /^(?:\d{1,2} *: *\d{2}(?: *: *\d{2})? *(?:[AP]M)?|\d{1,4}[./-]\d{1,2}[./-]\d{2,4})$/u.test(payload)) return false;
  if (payload !== code && /^(?:OR|AND|या|और|की|का|के)$/u.test(payload)) return false;

  // Check both "Rs. 500" and "500 INR only" without rejecting RS-17 or RS123A.
  const amount = payload.replace(/ *(?:ONLY|मात्र)$/u, '');
  const unit = amount.replace(/^[\d. ]+|[\d. ]+$/gu, '');
  if (unit === '' && amount !== payload) return false;
  return !/^(?:INR|RS|RUPEES?|रु|रू|रुपय[ेा]|रुपए)$/u.test(unit);
}

export function eventProblem(value: string, today: string, localTime: string): Bilingual | null {
  const { date, time, camera, amount } = parseEvent(value);
  if ([date, time, camera, amount].some((field) => field.includes('·'))) {
    return bi(
      'Enter one value per field. Remove the middle dot (·).',
      'हर खाने में एक ही मान भरें। बीच का बिंदु (·) हटाएँ।',
    );
  }
  if (!isValidIsoDate(date.trim()) || date.trim() > today) {
    return bi(
      'Check the capture date on this notice. It cannot be in the future.',
      'इस चालान में घटना की तारीख़ जाँचें। वह भविष्य की नहीं हो सकती।',
    );
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/u.test(digits(time))) {
    return bi(
      'Enter the printed time in 24-hour format, including seconds if shown.',
      'छपा समय 24 घंटे के प्रारूप में भरें। सेकंड दिखें तो वे भी भरें।',
    );
  }
  if (date.trim() === today && digits(time) > localTime) {
    return bi(
      'Check the capture time. It cannot be in the future in India.',
      'घटना का समय जाँचें। भारतीय समय के अनुसार यह भविष्य का नहीं हो सकता।',
    );
  }
  if (!usableCamera(camera)) {
    return bi(
      'Enter the printed camera or location code without its label. Mark the source unclear if the code is missing.',
      'बिना शीर्षक के कैमरे या स्थान का छपा हुआ कोड भरें। कोड न मिले तो स्रोत को अस्पष्ट चिह्नित करें।',
    );
  }
  if (!amountKey(amount)) {
    return bi('Enter the amount in rupees, such as 500 or 1,250.50.', 'राशि रुपये में भरें, जैसे 500 या 1,250.50।');
  }
  return null;
}

/** Called only for two reviewed, individually validated records. */
export function eventDifference(a: EventFields, b: EventFields): Bilingual | null {
  if (a.date.trim() !== b.date.trim()) return bi('The capture dates differ.', 'घटना की तारीख़ें अलग हैं।');
  if (digits(a.time) !== digits(b.time)) {
    return bi('The printed times or their precision differ.', 'दर्ज समय या उसमें दिए गए मिनट और सेकंड अलग हैं।');
  }
  if (normaliseIdentifier(a.camera) !== normaliseIdentifier(b.camera)) {
    return bi('The camera or location codes differ.', 'कैमरे या स्थान के कोड अलग हैं।');
  }
  if (amountKey(a.amount) !== amountKey(b.amount)) return bi('The amounts differ.', 'राशियाँ अलग हैं।');
  return null;
}
