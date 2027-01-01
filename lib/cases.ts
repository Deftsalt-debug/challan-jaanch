import type { Bilingual, Language } from './i18n.ts';
import { bi, localeTag } from './i18n.ts';

export type CaseKind = 'wrong-vehicle' | 'ambiguous-photo' | 'duplicate-event' | 'manual';
export type Outcome = 'supported' | 'review' | 'unable' | 'none';
export type FactSource = 'challan' | 'photo' | 'vehicle' | 'second-challan' | 'user';

export interface CaseFact {
  key: string;
  label: Bilingual;
  value: string;
  source: FactSource;
  sourceLabel: Bilingual;
  clarity: 'unreviewed' | 'clear' | 'unclear';
  decisive?: boolean;
  alternatives?: { value: string }[];
  help: Bilingual;
}

export interface DemoCase {
  id: string;
  kind: CaseKind;
  title: Bilingual;
  shortTitle: Bilingual;
  story: Bilingual;
  issueDate: string;
  challanNumber: string;
  offence: Bilingual;
  occurredAt: string;
  location: Bilingual;
  facts: CaseFact[];
  documentNames: string[];
  synthetic: boolean;
}

export interface Finding {
  id: string;
  title: Bilingual;
  neutralClaim: Bilingual;
  rule: string;
  anchors: string[];
  limitations: Bilingual[];
  packetEligible: boolean;
}

export interface CounterCheck {
  label: Bilingual;
  result: 'resolved' | 'unresolved' | 'not-applicable';
  explanation: Bilingual;
}

export interface Assessment {
  outcome: Outcome;
  eyebrow: Bilingual;
  headline: Bilingual;
  explanation: Bilingual;
  findings: Finding[];
  counterChecks: CounterCheck[];
  nextBestEvidence?: Bilingual;
}

export const cases: Record<string, DemoCase> = {
  'wrong-vehicle': {
    id: 'CJ-DEMO-0001',
    kind: 'wrong-vehicle',
    title: bi('The photograph shows another vehicle', 'फोटो में कोई दूसरा वाहन है'),
    shortTitle: bi('Clear vehicle mismatch', 'साफ़ वाहन बेमेल'),
    story: bi(
      'A synthetic challan is recorded against a blue hatchback, but its enforcement photograph shows a black two-wheeler with a different final plate digit.',
      'एक नकली चालान नीली हैचबैक पर दर्ज है, लेकिन उसकी कार्रवाई-फोटो में काला दोपहिया दिखता है और नंबर का आख़िरी अंक अलग है।',
    ),
    issueDate: '2026-08-12',
    challanNumber: 'DEMO-MH-260812-1001',
    offence: bi('Red-light violation · demo code', 'लाल बत्ती उल्लंघन · डेमो कोड'),
    occurredAt: '11 Aug 2026 · 09:42:18 IST',
    location: bi('Demo Junction A, Pune', 'डेमो जंक्शन A, पुणे'),
    documentNames: ['synthetic-challan-0001.pdf', 'synthetic-vehicle-record-0001.pdf'],
    synthetic: true,
    facts: [
      { key: 'recordPlate', label: bi('Registration on challan', 'चालान पर पंजीकरण नंबर'), value: 'ZZ00CJ0001', source: 'challan', sourceLabel: bi('Challan record · field 04', 'चालान रिकॉर्ड · फ़ील्ड 04'), clarity: 'clear', decisive: true, help: bi('Printed registration mark on the synthetic challan.', 'नकली चालान पर छपा पंजीकरण चिह्न।') },
      { key: 'photoPlate', label: bi('Plate visible in photograph', 'फोटो में दिख रहा नंबर'), value: 'ZZ00CJ0007', source: 'photo', sourceLabel: bi('Enforcement photo · highlighted crop', 'कार्रवाई-फोटो · चिह्नित हिस्सा'), clarity: 'clear', decisive: true, help: bi('Visible plate read from the supplied enforcement photograph.', 'दी गई कार्रवाई-फोटो से पढ़ा गया नंबर।') },
      { key: 'rcPlate', label: bi('Registration on vehicle record', 'वाहन रिकॉर्ड पर पंजीकरण नंबर'), value: 'ZZ00CJ0001', source: 'vehicle', sourceLabel: bi('Vehicle record · registration field', 'वाहन रिकॉर्ड · पंजीकरण फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Registration confirmed from the supplied synthetic vehicle record.', 'दिए गए नकली वाहन रिकॉर्ड से पुष्ट पंजीकरण।') },
      { key: 'photoFamily', label: bi('Vehicle family in photograph', 'फोटो में वाहन का प्रकार'), value: 'Two-wheeler', source: 'photo', sourceLabel: bi('Enforcement photo · full frame', 'कार्रवाई-फोटो · पूरा फ़्रेम'), clarity: 'clear', decisive: true, help: bi('Broad vehicle family only; the system does not infer a specific model.', 'सिर्फ़ मोटा प्रकार; सिस्टम कोई ख़ास मॉडल नहीं बताता।') },
      { key: 'rcFamily', label: bi('Vehicle family on record', 'रिकॉर्ड पर वाहन का प्रकार'), value: 'Passenger car', source: 'vehicle', sourceLabel: bi('Vehicle record · class field', 'वाहन रिकॉर्ड · श्रेणी फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Normalised from the vehicle-class field.', 'वाहन-श्रेणी फ़ील्ड से सामान्यीकृत।') },
      { key: 'rcColour', label: bi('Colour on vehicle record', 'वाहन रिकॉर्ड पर रंग'), value: 'Blue', source: 'vehicle', sourceLabel: bi('Vehicle record · colour field', 'वाहन रिकॉर्ड · रंग फ़ील्ड'), clarity: 'clear', help: bi('Colour is corroborating context only and never creates a finding by itself.', 'रंग सिर्फ़ सहायक संदर्भ है; अकेले इससे कोई निष्कर्ष नहीं बनता।') },
    ],
  },
  'ambiguous-photo': {
    id: 'CJ-DEMO-0002',
    kind: 'ambiguous-photo',
    title: bi('The image is too unclear to decide', 'तस्वीर इतनी धुंधली है कि फ़ैसला नहीं हो सकता'),
    shortTitle: bi('Ambiguous plate — refusal', 'अस्पष्ट नंबर — इनकार'),
    story: bi(
      'The final character may be Z or 2. Because that character would determine the finding, Challan Jaanch refuses to manufacture a mismatch.',
      'आख़िरी अक्षर Z भी हो सकता है और 2 भी। चूँकि यही अक्षर नतीजा तय करता, चालान जाँच झूठा बेमेल बनाने से इनकार करता है।',
    ),
    issueDate: '2026-08-15',
    challanNumber: 'DEMO-MH-260815-2001',
    offence: bi('Speeding · demo code', 'तेज़ रफ़्तार · डेमो कोड'),
    occurredAt: '14 Aug 2026 · 21:16:09 IST',
    location: bi('Demo Junction B, Mumbai', 'डेमो जंक्शन B, मुंबई'),
    documentNames: ['synthetic-challan-0002.pdf', 'synthetic-vehicle-record-0002.pdf'],
    synthetic: true,
    facts: [
      { key: 'recordPlate', label: bi('Registration on challan', 'चालान पर पंजीकरण नंबर'), value: 'ZZ00CJ0002', source: 'challan', sourceLabel: bi('Challan record · field 04', 'चालान रिकॉर्ड · फ़ील्ड 04'), clarity: 'clear', decisive: true, help: bi('Printed registration mark on the synthetic challan.', 'नकली चालान पर छपा पंजीकरण चिह्न।') },
      { key: 'photoPlate', label: bi('Possible plate in photograph', 'फोटो में संभावित नंबर'), value: 'ZZ00CJ000Z', source: 'photo', sourceLabel: bi('Enforcement photo · blurred crop', 'कार्रवाई-फोटो · धुंधला हिस्सा'), clarity: 'unclear', decisive: true, alternatives: [{ value: 'ZZ00CJ0002' }], help: bi('Two readings remain plausible; neither is safe to treat as fact.', 'दो पाठ संभव हैं; किसी को भी तथ्य मानना सुरक्षित नहीं।') },
      { key: 'rcPlate', label: bi('Registration on vehicle record', 'वाहन रिकॉर्ड पर पंजीकरण नंबर'), value: 'ZZ00CJ0002', source: 'vehicle', sourceLabel: bi('Vehicle record · registration field', 'वाहन रिकॉर्ड · पंजीकरण फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Registration confirmed from the supplied synthetic record.', 'दिए गए नकली रिकॉर्ड से पुष्ट पंजीकरण।') },
      { key: 'photoFamily', label: bi('Vehicle family in photograph', 'फोटो में वाहन का प्रकार'), value: 'Unknown', source: 'photo', sourceLabel: bi('Enforcement photo · full frame', 'कार्रवाई-फोटो · पूरा फ़्रेम'), clarity: 'unclear', decisive: true, help: bi('The frame is too dark for a dependable broad-class reading.', 'फ़्रेम इतना अंधेरा है कि मोटा प्रकार भी भरोसे से नहीं पढ़ा जा सकता।') },
      { key: 'rcFamily', label: bi('Vehicle family on record', 'रिकॉर्ड पर वाहन का प्रकार'), value: 'Passenger car', source: 'vehicle', sourceLabel: bi('Vehicle record · class field', 'वाहन रिकॉर्ड · श्रेणी फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Normalised from the vehicle-class field.', 'वाहन-श्रेणी फ़ील्ड से सामान्यीकृत।') },
    ],
  },
  'duplicate-event': {
    id: 'CJ-DEMO-0003',
    kind: 'duplicate-event',
    title: bi('One capture appears twice', 'एक ही कैप्चर दो बार दर्ज है'),
    shortTitle: bi('Exact duplicate event', 'बिल्कुल एक जैसी घटना'),
    story: bi(
      'Two distinct synthetic challan numbers point to the same capture identifier, timestamp, camera, offence and amount.',
      'दो अलग-अलग नकली चालान नंबर एक ही कैप्चर पहचान, समय, कैमरे, अपराध और राशि की ओर इशारा करते हैं।',
    ),
    issueDate: '2026-08-14',
    challanNumber: 'DEMO-MH-260814-3001 / 3002',
    offence: bi('Stop-line violation · demo code', 'स्टॉप-लाइन उल्लंघन · डेमो कोड'),
    occurredAt: '14 Aug 2026 · 18:07:04 IST',
    location: bi('Demo Junction C, Mumbai', 'डेमो जंक्शन C, मुंबई'),
    documentNames: ['synthetic-challan-3001.pdf', 'synthetic-challan-3002.pdf', 'synthetic-vehicle-record-0003.pdf'],
    synthetic: true,
    facts: [
      { key: 'challanA', label: bi('First challan number', 'पहला चालान नंबर'), value: 'DEMO-MH-260814-3001', source: 'challan', sourceLabel: bi('Challan A · heading', 'चालान A · शीर्षक'), clarity: 'clear', decisive: true, help: bi('First independently issued synthetic challan number.', 'अलग से जारी पहला नकली चालान नंबर।') },
      { key: 'challanB', label: bi('Second challan number', 'दूसरा चालान नंबर'), value: 'DEMO-MH-260814-3002', source: 'second-challan', sourceLabel: bi('Challan B · heading', 'चालान B · शीर्षक'), clarity: 'clear', decisive: true, help: bi('Second independently issued synthetic challan number.', 'अलग से जारी दूसरा नकली चालान नंबर।') },
      { key: 'captureA', label: bi('Capture ID · first record', 'कैप्चर पहचान · पहला रिकॉर्ड'), value: 'CJ-CAM-44-000771', source: 'challan', sourceLabel: bi('Challan A · evidence metadata', 'चालान A · साक्ष्य मेटाडेटा'), clarity: 'clear', decisive: true, help: bi('Capture identifier included in the supplied evidence bundle.', 'दिए गए साक्ष्य बंडल में शामिल कैप्चर पहचान।') },
      { key: 'captureB', label: bi('Capture ID · second record', 'कैप्चर पहचान · दूसरा रिकॉर्ड'), value: 'CJ-CAM-44-000771', source: 'second-challan', sourceLabel: bi('Challan B · evidence metadata', 'चालान B · साक्ष्य मेटाडेटा'), clarity: 'clear', decisive: true, help: bi('Same capture identifier appears on the second record.', 'वही कैप्चर पहचान दूसरे रिकॉर्ड पर भी है।') },
      { key: 'eventA', label: bi('Event fingerprint · first', 'घटना पहचान · पहली'), value: '18:07:04 · CJ-CAM-44 · ₹500', source: 'challan', sourceLabel: bi('Challan A · event fields', 'चालान A · घटना फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Time, camera and amount condensed for comparison.', 'तुलना के लिए समय, कैमरा और राशि एक साथ।') },
      { key: 'eventB', label: bi('Event fingerprint · second', 'घटना पहचान · दूसरी'), value: '18:07:04 · CJ-CAM-44 · ₹500', source: 'second-challan', sourceLabel: bi('Challan B · event fields', 'चालान B · घटना फ़ील्ड'), clarity: 'clear', decisive: true, help: bi('Same time, camera and amount on the second record.', 'दूसरे रिकॉर्ड पर भी वही समय, कैमरा और राशि।') },
    ],
  },
};

export type ManualCaseKind = 'wrong-vehicle' | 'duplicate-event';
export type ManualCaseSource = 'manual' | 'ai';

export interface ManualCaseInput {
  challanNumber?: string | null;
  issueDate?: string | null;
  recordPlate?: string | null;
  photoPlate?: string | null;
  rcPlate?: string | null;
  photoFamily?: string | null;
  rcFamily?: string | null;
  occurredAt?: string | null;
  location?: string | null;
  offence?: string | null;
  amount?: string | null;
}

const NOT_EXTRACTED = bi('Not extracted', 'नहीं निकला');

/**
 * Builds a citizen case for either comparison type. Every decisive fact starts
 * `unreviewed`, whatever its origin: an AI-extracted value is still a guess
 * until the citizen has checked it against the original. Files are optional —
 * a citizen reading a paper challan can type the fields directly — so document
 * names may be empty.
 */
export function buildManualCase(kind: ManualCaseKind, input: ManualCaseInput, documentNames: string[], source: ManualCaseSource = 'manual'): DemoCase {
  const value = (entry: string | null | undefined) => entry?.trim() ?? '';
  const story = source === 'ai'
    ? bi(
      'Observable fields extracted from the supplied documents. Every decisive value must be checked against the original before comparison.',
      'दिए गए दस्तावेज़ों से निकाले गए दिखने वाले फ़ील्ड। तुलना से पहले हर निर्णायक मान मूल दस्तावेज़ से मिलाना ज़रूरी है।',
    )
    : bi(
      'A local workspace for entering only the observable comparison fields. Nothing typed here leaves this browser.',
      'सिर्फ़ दिखने वाले तुलना फ़ील्ड भरने के लिए स्थानीय कार्यक्षेत्र। यहाँ लिखा कुछ भी इस ब्राउज़र से बाहर नहीं जाता।',
    );
  const base = {
    id: `CJ-LOCAL-${Date.now().toString().slice(-6)}`,
    story,
    issueDate: isValidIsoDate(value(input.issueDate)) ? value(input.issueDate) : '',
    challanNumber: value(input.challanNumber),
    offence: value(input.offence) ? bi(value(input.offence), value(input.offence)) : NOT_EXTRACTED,
    occurredAt: value(input.occurredAt),
    location: value(input.location) ? bi(value(input.location), value(input.location)) : NOT_EXTRACTED,
    documentNames,
    synthetic: false,
  };

  if (kind === 'duplicate-event') {
    return {
      ...base,
      kind,
      title: bi('Two challans for one event', 'एक घटना के दो चालान'),
      shortTitle: bi('Your duplicate-event case', 'आपका दोहरी-घटना केस'),
      facts: [
        { key: 'challanA', label: bi('First challan number', 'पहला चालान नंबर'), value: '', source: 'challan', sourceLabel: bi('First challan · heading', 'पहला चालान · शीर्षक'), clarity: 'unreviewed', decisive: true, help: bi('Copy the challan number exactly as printed on the first record.', 'पहले रिकॉर्ड पर छपा चालान नंबर हूबहू लिखें।') },
        { key: 'challanB', label: bi('Second challan number', 'दूसरा चालान नंबर'), value: '', source: 'second-challan', sourceLabel: bi('Second challan · heading', 'दूसरा चालान · शीर्षक'), clarity: 'unreviewed', decisive: true, help: bi('It must differ from the first number, or these are the same record.', 'यह पहले नंबर से अलग होना चाहिए, वरना यह एक ही रिकॉर्ड है।') },
        { key: 'captureA', label: bi('Capture or image ID · first', 'कैप्चर या छवि पहचान · पहला'), value: '', source: 'challan', sourceLabel: bi('First challan · evidence metadata', 'पहला चालान · साक्ष्य मेटाडेटा'), clarity: 'unreviewed', decisive: true, help: bi('The camera capture, image, or notice ID printed with the evidence. Leave blank if none is printed.', 'साक्ष्य के साथ छपी कैमरा कैप्चर, छवि या नोटिस पहचान। न छपी हो तो ख़ाली छोड़ें।') },
        { key: 'captureB', label: bi('Capture or image ID · second', 'कैप्चर या छवि पहचान · दूसरा'), value: '', source: 'second-challan', sourceLabel: bi('Second challan · evidence metadata', 'दूसरा चालान · साक्ष्य मेटाडेटा'), clarity: 'unreviewed', decisive: true, help: bi('Copy it exactly. A finding needs the same ID on both records.', 'हूबहू लिखें। निष्कर्ष के लिए दोनों रिकॉर्ड पर एक ही पहचान चाहिए।') },
        { key: 'eventA', label: bi('Time · camera · amount · first', 'समय · कैमरा · राशि · पहला'), value: '', source: 'challan', sourceLabel: bi('First challan · event fields', 'पहला चालान · घटना फ़ील्ड'), clarity: 'unreviewed', decisive: true, help: bi('Write the offence time, camera or location code, and amount in one line, e.g. 18:07:04 · CAM-44 · ₹500.', 'अपराध का समय, कैमरा या स्थान कोड और राशि एक पंक्ति में लिखें, जैसे 18:07:04 · CAM-44 · ₹500।') },
        { key: 'eventB', label: bi('Time · camera · amount · second', 'समय · कैमरा · राशि · दूसरा'), value: '', source: 'second-challan', sourceLabel: bi('Second challan · event fields', 'दूसरा चालान · घटना फ़ील्ड'), clarity: 'unreviewed', decisive: true, help: bi('Use the same format as the first record so the comparison is exact.', 'पहले रिकॉर्ड जैसा ही प्रारूप रखें ताकि तुलना सटीक हो।') },
      ],
    };
  }

  return {
    ...base,
    kind: 'manual',
    title: bi('Citizen-supplied document comparison', 'नागरिक द्वारा दिए दस्तावेज़ों की तुलना'),
    shortTitle: bi('Your local case', 'आपका स्थानीय केस'),
    facts: [
      { key: 'recordPlate', label: bi('Registration on challan', 'चालान पर पंजीकरण नंबर'), value: value(input.recordPlate), source: 'challan', sourceLabel: bi('Challan · printed registration field', 'चालान · छपा पंजीकरण फ़ील्ड'), clarity: 'unreviewed', decisive: true, help: bi('Check every character against the original document.', 'हर अक्षर मूल दस्तावेज़ से मिलाएँ।') },
      { key: 'photoPlate', label: bi('Plate visible in photograph', 'फोटो में दिख रहा नंबर'), value: value(input.photoPlate), source: 'photo', sourceLabel: bi('Evidence image', 'साक्ष्य छवि'), clarity: 'unreviewed', decisive: true, help: bi('Leave blank when the plate is not fully visible.', 'अगर नंबर पूरा नहीं दिख रहा तो ख़ाली छोड़ें।') },
      { key: 'rcPlate', label: bi('Registration on vehicle record', 'वाहन रिकॉर्ड पर पंजीकरण नंबर'), value: value(input.rcPlate), source: 'vehicle', sourceLabel: bi('Vehicle record', 'वाहन रिकॉर्ड'), clarity: 'unreviewed', decisive: true, help: bi('Check every character against the registration certificate.', 'हर अक्षर पंजीकरण प्रमाणपत्र से मिलाएँ।') },
      { key: 'photoFamily', label: bi('Vehicle family in photograph', 'फोटो में वाहन का प्रकार'), value: value(input.photoFamily) || 'Unknown', source: 'photo', sourceLabel: bi('Evidence image · full frame', 'साक्ष्य छवि · पूरा फ़्रेम'), clarity: 'unreviewed', decisive: true, help: bi('Choose the broad family only. Pick Unknown if the frame does not show it.', 'सिर्फ़ मोटा प्रकार चुनें। फ़्रेम में न दिखे तो अज्ञात चुनें।') },
      { key: 'rcFamily', label: bi('Vehicle family on record', 'रिकॉर्ड पर वाहन का प्रकार'), value: value(input.rcFamily) || 'Unknown', source: 'vehicle', sourceLabel: bi('Vehicle record · class field', 'वाहन रिकॉर्ड · श्रेणी फ़ील्ड'), clarity: 'unreviewed', decisive: true, help: bi('Choose the broad family rather than a specific model.', 'किसी ख़ास मॉडल के बजाय मोटा प्रकार चुनें।') },
    ],
  };
}

export function cloneCase(source: DemoCase): DemoCase {
  return JSON.parse(JSON.stringify(source)) as DemoCase;
}

export function maskIdentifier(value: string): string {
  const identifier = Array.from(value.trim());
  // Never expose the entire value, including when separators pad a short code.
  if (identifier.filter(char => /[\p{L}\p{N}]/u.test(char)).length < 10) return '••••';
  return `${identifier.slice(0, 2).join('')}••••${identifier.slice(-4).join('')}`;
}

/** Masks every challan and registration identifier that can appear in prose. */
export function redactCaseText(value: string, caseFile: DemoCase): string {
  const identifiers = [
    ...caseFile.challanNumber.split(' / '),
    ...caseFile.facts.filter((fact) => /plate|^challan[AB]$/iu.test(fact.key)).map((fact) => fact.value),
  ].filter(entry => entry.trim());
  return [...new Set(identifiers)]
    .sort((left, right) => right.length - left.length)
    .reduce((text, identifier) => text.replaceAll(identifier, () => maskIdentifier(identifier)), value);
}

/** Trims and case-folds a typed identifier without touching its characters. */
export function normaliseIdentifier(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function normaliseRegistration(value: string): string {
  return value.normalize('NFKC').toUpperCase().replace(/[\s-]/g, '');
}

const plateKeys = ['recordPlate', 'photoPlate', 'rcPlate'];
const classKeys = ['photoFamily', 'rcFamily'];
const duplicateKeys = ['challanA', 'challanB', 'captureA', 'captureB', 'eventA', 'eventB'];

export function factLimit(key: string): number {
  if (plateKeys.includes(key)) return 32;
  return key.startsWith('event') ? 180 : 96;
}

const eventAmount = /^(?:(?:₹|INR|RS\.?) *)?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/u;
const cameraLabel = /^(?:CAMERA|CAM|CCTV|LOCATION|कैमरा|कैमरे|सीसीटीवी|स्थान)?(?:ID|CODE|NUMBER|NO|आईडी|आइडी|कोड|नं|नंबर|नम्बर|संख्या|क्रमांक)?$/u;
const missingCamera = new Set([
  'UNSPECIFIED', 'NA', 'NIL', 'NONE', 'NULL', 'UNKNOWN', 'UNAVAILABLE', 'ABSENT', 'MISSING', 'UNCLEAR', 'UNREADABLE',
  'NOCAMERA', 'NOLOCATION', 'NOCAM', 'NOTPRINTED', 'NOTPRESENT', 'NOTRECORDED',
  'NOTAPPLICABLE', 'NOTAVAILABLE', 'NOTKNOWN', 'NOTPROVIDED', 'NOTVISIBLE', 'NOTSHOWN', 'NOTGIVEN',
  'अज्ञात', 'अनुपलब्ध', 'अस्पष्ट', 'उपलब्धनहीं', 'पतानहीं', 'लागूनहीं', 'नहींदिया', 'दर्जनहीं', 'नहीं',
]);

function hasCamera(camera: string) {
  if (/₹|\d *\/ *[-−]/u.test(camera)) return false;
  // Ignore labels only for validation. Keep internal punctuation so RS-17 stays a code.
  const payload = camera
    .replace(/[\p{L}\p{M}\p{N}]+/gu, word => cameraLabel.test(word) ? '' : word)
    .replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');
  const marker = payload.replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  if (!/[\p{L}\p{N}]/u.test(marker) || /^(?:0+|X+)$/u.test(marker) || missingCamera.has(marker)) return false;
  // A complete date or clock reading is a different event field. Keep
  // prefixed identifiers such as CAM-12:34 distinct from a bare timestamp.
  if (!camera.endsWith('-' + payload) &&
      /^(?:\d{1,2} *: *\d{2}(?: *: *\d{2})? *(?:[AP]M)?|\d{1,4}[./-]\d{1,2}[./-]\d{2,4})$/u.test(payload)) return false;
  if (payload !== camera && /^(?:OR|AND|या|और|की|का|के)$/u.test(payload)) return false;

  // Check both "Rs. 500" and "500 INR only" without rejecting RS-17 or RS123A.
  const amount = payload.replace(/ *(?:ONLY|मात्र)$/u, '');
  const unit = amount.replace(/^[\d. ]+|[\d. ]+$/gu, '');
  if (unit === '' && amount !== payload) return false;
  return !/^(?:INR|RS|RUPEES?|रु|रू|रुपय[ेा]|रुपए)$/u.test(unit);
}

function eventParts(value: string) {
  const text = normaliseIdentifier(value).replace(/[०-९]/gu, digit => String(digit.charCodeAt(0) - 0x0966));
  // A grouping comma in the amount must never manufacture a missing camera.
  const parts = /^([^·,|]+)([·,|])([^·,|]+)\2(.+)$/u.exec(text);
  if (!parts) return null;
  const [, time, separator, camera, amount] = parts.map(part => part.trim());
  if (separator === ',' && eventAmount.test(camera + ',' + amount)) return null;
  if (!/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/u.test(time) &&
      !/^(?:0?[1-9]|1[0-2]):[0-5]\d(?::[0-5]\d)? ?[AP]M$/u.test(time)) return null;
  if (!hasCamera(camera) || !eventAmount.test(amount)) return null;
  return { time, camera, amount };
}

/** Basic input checks only. We do not certify a vehicle registration format. */
export function factProblem(fact: CaseFact): Bilingual | null {
  const value = fact.value.normalize('NFKC').trim();
  if (!value) return bi('Enter the value shown in the record.', 'रिकॉर्ड में दिख रहा मान भरें।');
  if (fact.value.length > factLimit(fact.key) || /[\p{Cc}\p{Cf}]/u.test(value)) {
    return bi('Check the length and remove hidden characters.', 'लंबाई जाँचें और छिपे हुए अक्षर हटाएँ।');
  }
  if (plateKeys.includes(fact.key)) {
    if (!/^[A-Z0-9 -]+$/iu.test(value) || !/[0-9]/u.test(value)) {
      return bi('Use the registration as printed, with letters, digits, spaces or hyphens. Include its digits.',
        'पंजीकरण जैसा छपा है वैसा भरें। अंग्रेज़ी अक्षर, अंक, खाली जगह या हाइफ़न इस्तेमाल करें। अंक ज़रूर भरें।');
    }
  } else if (fact.key.startsWith('event') && !eventParts(value)) {
    return bi('Include the time, camera or location code, and amount. For example, 18:07 · CAM-44 · ₹500.',
      'समय, कैमरा या स्थान कोड और राशि भरें। उदाहरण के लिए 18:07 · CAM-44 · ₹500।');
  } else if (classKeys.includes(fact.key) && !Object.hasOwn(vehicleFamilies, fact.value)) {
    return bi('Choose a listed vehicle type.', 'सूची से वाहन का प्रकार चुनें।');
  } else if (!/[\p{L}\p{N}]/u.test(value)) {
    return bi('Include the identifying letters or numbers.', 'पहचान वाले अक्षर या अंक भरें।');
  }
  return null;
}

export function canConfirm(fact: CaseFact): boolean {
  return (fact.clarity === 'clear' || fact.clarity === 'unclear') && !factProblem(fact);
}

export function canMakePacket(assessment: Assessment): boolean {
  return assessment.outcome === 'supported' && assessment.findings.length > 0 &&
    assessment.findings.every(finding => finding.packetEligible);
}

function allConfirmed(keys: string[], confirmed: Set<string>): boolean {
  return keys.every((key) => confirmed.has(key));
}

export function assessCase(caseFile: DemoCase, confirmed: Set<string>): Assessment {
  const byKey = Object.fromEntries(caseFile.facts.map((fact) => [fact.key, fact]));

  const required = caseFile.kind === 'duplicate-event' ? duplicateKeys : [...plateKeys, ...classKeys];
  if (Object.keys(byKey).length !== caseFile.facts.length ||
      required.some(key => !byKey[key]?.decisive || !canConfirm(byKey[key]))) {
    return pendingAssessment(bi(
      'Review each decisive value and its source clarity before comparing.',
      'तुलना से पहले हर निर्णायक मान और उसके स्रोत की स्पष्टता जाँचें।',
    ));
  }

  if (caseFile.kind === 'duplicate-event') {
    const keys = duplicateKeys;
    if (!allConfirmed(keys, confirmed)) {
      return pendingAssessment(bi(
        'Confirm all six decisive fields before comparing the records.',
        'रिकॉर्ड मिलाने से पहले छहों निर्णायक फ़ील्ड पुष्ट करें।',
      ));
    }
    if (keys.some(key => byKey[key].clarity !== 'clear' || byKey[key].alternatives?.length)) {
      return {
        outcome: 'unable',
        eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
        headline: bi('The two records cannot be matched reliably.', 'दोनों रिकॉर्ड का भरोसेमंद मिलान नहीं हो सकता।'),
        explanation: bi('One or more required identifiers or event details are unclear.', 'ज़रूरी पहचान या घटना का कोई विवरण साफ़ नहीं है।'),
        findings: [], counterChecks: [],
        nextBestEvidence: bi('Compare the complete notices and their original capture details.', 'दोनों पूरे चालान और उनके मूल कैप्चर विवरण मिलाएँ।'),
      };
    }
    const same = (left: string, right: string) => normaliseIdentifier(left) === normaliseIdentifier(right);
    const first = eventParts(byKey.eventA.value);
    const second = eventParts(byKey.eventB.value);
    const exactDuplicate = !same(byKey.challanA.value, byKey.challanB.value) &&
      same(byKey.captureA.value, byKey.captureB.value) && first && second &&
      first.time === second.time && first.camera === second.camera && first.amount === second.amount;
    if (exactDuplicate) {
      return {
        outcome: 'supported',
        eyebrow: bi('Objective ground found', 'वस्तुनिष्ठ आधार मिला'),
        headline: bi('The supplied records describe the same capture twice.', 'दिए गए रिकॉर्ड एक ही कैप्चर को दो बार दर्ज करते हैं।'),
        explanation: bi(
          'Distinct challan numbers share an identical capture identifier and event fingerprint. This is a record-level contradiction, not a prediction about the authority’s decision.',
          'अलग-अलग चालान नंबरों की कैप्चर पहचान और घटना पहचान एक जैसी है। यह रिकॉर्ड-स्तर का विरोधाभास है, अधिकारी के फ़ैसले की भविष्यवाणी नहीं।',
        ),
        findings: [{
          id: 'F-DUP-01',
          title: bi('Exact duplicate event', 'बिल्कुल एक जैसी घटना'),
          neutralClaim: bi(
            'Two distinct challan numbers in the supplied records point to the same capture identifier, time, camera and amount.',
            'दिए गए रिकॉर्ड में दो अलग चालान नंबर एक ही कैप्चर पहचान, समय, कैमरे और राशि की ओर इशारा करते हैं।',
          ),
          rule: 'EXACT_DUPLICATE_EVENT',
          anchors: keys,
          limitations: [bi(
            'The authority must confirm whether the records represent separate statutory offences.',
            'यह अधिकारी को तय करना है कि दोनों रिकॉर्ड अलग-अलग वैधानिक अपराध हैं या नहीं।',
          )],
          packetEligible: true,
        }],
        counterChecks: [
          { label: bi('Distinct challan numbers', 'अलग-अलग चालान नंबर'), result: 'resolved', explanation: bi('The two record identifiers are different.', 'दोनों रिकॉर्ड की पहचान अलग है।') },
          { label: bi('Same underlying capture', 'एक ही मूल कैप्चर'), result: 'resolved', explanation: bi('Capture identifier, time, camera and amount match exactly.', 'कैप्चर पहचान, समय, कैमरा और राशि पूरी तरह मेल खाते हैं।') },
          { label: bi('Separate offences ruled out', 'अलग अपराध होने की संभावना'), result: 'unresolved', explanation: bi('Only the issuing authority can confirm whether separate provisions were intentionally charged.', 'सिर्फ़ जारी करने वाला अधिकारी बता सकता है कि अलग धाराएँ जानबूझकर लगाई गई थीं या नहीं।') },
        ],
      };
    }
    return noGroundAssessment();
  }

  if (!allConfirmed([...plateKeys, ...classKeys], confirmed)) {
    return pendingAssessment(bi(
      'Confirm the five decisive facts before the comparison runs.',
      'तुलना चलाने से पहले पाँचों निर्णायक तथ्य पुष्ट करें।',
    ));
  }

  const photoPlate = byKey.photoPlate;
  if (plateKeys.some((key) => byKey[key].clarity !== 'clear' || byKey[key].alternatives?.length)) {
    const alternate = photoPlate.alternatives?.[0]?.value;
    return {
      outcome: 'unable',
      eyebrow: bi('Unable to assess safely', 'सुरक्षित रूप से आकलन संभव नहीं'),
      headline: bi('The registration sources are not clear enough.', 'पंजीकरण के स्रोत पर्याप्त साफ़ नहीं हैं।'),
      explanation: bi(
        'At least one registration source is unclear or has an alternative reading. Review the originals before making a plate comparison.',
        'कम से कम एक पंजीकरण स्रोत अस्पष्ट है या उसका दूसरा पाठ संभव है। नंबर की तुलना से पहले मूल दस्तावेज़ जाँचें।',
      ),
      findings: [],
      counterChecks: [
        { label: bi('Full plate visible', 'पूरा नंबर दिख रहा है'), result: 'unresolved', explanation: bi('A complete, clear reading has not been established for every registration source.', 'हर पंजीकरण स्रोत का पूरा और साफ़ पाठ स्थापित नहीं हुआ है।') },
        ...(alternate ? [{
          label: bi('Alternative reading remains', 'दूसरा संभावित पाठ बाकी है'),
          result: 'unresolved' as const,
          explanation: bi(`${alternate} remains plausible.`, `${alternate} अब भी संभव है।`),
        }] : []),
      ],
      nextBestEvidence: bi(
        'Review clearer original registration records and the uncropped enforcement photograph.',
        'पंजीकरण के अधिक साफ़ मूल रिकॉर्ड और बिना काटी गई कार्रवाई-फोटो जाँचें।',
      ),
    };
  }

  const recordPlate = normaliseRegistration(byKey.recordPlate.value);
  const visiblePlate = normaliseRegistration(photoPlate.value);
  const rcPlate = normaliseRegistration(byKey.rcPlate.value);
  // A class mismatch only means something if the supplied vehicle record
  // belongs to the registration cited by the notice.
  if (recordPlate !== rcPlate) {
    return {
      outcome: 'unable',
      eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
      headline: bi('The challan and the vehicle record disagree.', 'चालान और वाहन रिकॉर्ड के नंबर अलग हैं।'),
      explanation: bi('There is no common registration to compare against the photo.', 'फोटो से मिलाने के लिए दोनों रिकॉर्ड में एक जैसा नंबर नहीं है।'),
      findings: [], counterChecks: [],
      nextBestEvidence: bi('Check the notice and registration certificate belong together.', 'जाँचें कि चालान और पंजीकरण प्रमाणपत्र एक ही वाहन के हैं।'),
    };
  }
  const plateConflict = visiblePlate !== rcPlate;
  const familySourcesClear = byKey.photoFamily.value !== 'Unknown'
    && byKey.rcFamily.value !== 'Unknown'
    && byKey.photoFamily.clarity === 'clear' && byKey.rcFamily.clarity === 'clear';
  const familyConflict = familySourcesClear && byKey.photoFamily.value !== byKey.rcFamily.value;

  // A clear plate contradiction is independently sufficient. Without one, an
  // unreadable vehicle family must produce an abstention rather than the much
  // stronger (and misleading) "No objective ground found" outcome.
  if (!plateConflict && !familySourcesClear) {
    return {
      outcome: 'unable',
      eyebrow: bi('Unable to assess safely', 'सुरक्षित रूप से आकलन संभव नहीं'),
      headline: bi('The vehicle family is not clear enough.', 'वाहन का प्रकार पर्याप्त साफ़ नहीं है।'),
      explanation: bi(
        'The supplied photograph or vehicle record does not support a dependable broad-class comparison. Challan Jaanch will not treat missing clarity as agreement.',
        'दी गई फोटो या वाहन रिकॉर्ड से वाहन के मोटे प्रकार की भरोसेमंद तुलना नहीं हो सकती। चालान जाँच अस्पष्टता को मेल मानकर नहीं चलेगा।',
      ),
      findings: [],
      counterChecks: [
        {
          label: bi('Broad vehicle family visible', 'वाहन का मोटा प्रकार साफ़ दिखता है'),
          result: 'unresolved',
          explanation: bi('Mark the source as clear only when the broad family is visible in the original.', 'स्रोत को तभी साफ़ मानें जब मूल में वाहन का मोटा प्रकार साफ़ दिखे।'),
        },
        {
          label: bi('Plate contradiction independently supported', 'नंबर का विरोधाभास अलग से प्रमाणित'),
          result: 'unresolved',
          explanation: bi('The confirmed plate fields do not independently support a contradiction.', 'पुष्ट नंबर फ़ील्ड अलग से कोई विरोधाभास प्रमाणित नहीं करते।'),
        },
      ],
      nextBestEvidence: bi(
        'Use the original full-frame enforcement photograph or a clearer vehicle record.',
        'मूल पूरे फ़्रेम वाली कार्रवाई-फोटो या ज़्यादा साफ़ वाहन रिकॉर्ड इस्तेमाल करें।',
      ),
    };
  }

  const findings: Finding[] = [];
  if (plateConflict) {
    findings.push({
      id: 'F-REG-01',
      title: bi('Registration-mark conflict', 'पंजीकरण नंबर में विरोधाभास'),
      neutralClaim: bi(
        `The challan and vehicle record show ${byKey.rcPlate.value}, while the supplied enforcement photograph shows ${photoPlate.value}.`,
        `चालान और वाहन रिकॉर्ड में ${byKey.rcPlate.value} है, जबकि दी गई कार्रवाई-फोटो में ${photoPlate.value} दिखता है।`,
      ),
      rule: 'REGISTRATION_MARK_CONFLICT',
      anchors: plateKeys,
      limitations: [bi('The product does not determine why the records conflict.', 'यह उत्पाद यह तय नहीं करता कि रिकॉर्ड में अंतर क्यों है।')],
      packetEligible: true,
    });
  }
  if (familyConflict) {
    findings.push({
      id: 'F-CLASS-01',
      title: bi('Broad vehicle-family conflict', 'वाहन के प्रकार में विरोधाभास'),
      neutralClaim: bi(
        `The enforcement photograph appears to show a ${byKey.photoFamily.value.toLowerCase()}, while the supplied vehicle record says ${byKey.rcFamily.value.toLowerCase()}.`,
        `कार्रवाई-फोटो में ${vehicleFamilyHindi(byKey.photoFamily.value)} दिखता है, जबकि दिए गए वाहन रिकॉर्ड में ${vehicleFamilyHindi(byKey.rcFamily.value)} लिखा है।`,
      ),
      rule: 'VEHICLE_FAMILY_CONFLICT',
      anchors: classKeys,
      limitations: [bi('Only broad vehicle families are compared; model identity is not inferred.', 'सिर्फ़ मोटे प्रकार की तुलना होती है; मॉडल की पहचान नहीं की जाती।')],
      packetEligible: true,
    });
  }

  if (!findings.length) return noGroundAssessment();
  return {
    outcome: 'supported',
    eyebrow: bi('Objective ground found', 'वस्तुनिष्ठ आधार मिला'),
    headline: findings.length > 1
      ? bi('Two independent contradictions are supported.', 'दो अलग-अलग विरोधाभास प्रमाणित हैं।')
      : bi('One objective contradiction is supported.', 'एक वस्तुनिष्ठ विरोधाभास प्रमाणित है।'),
    explanation: bi(
      'The conclusion is limited to conflicts visible in the supplied records. It does not declare the challan invalid or predict the grievance outcome.',
      'यह निष्कर्ष सिर्फ़ दिए गए रिकॉर्ड में दिखने वाले अंतर तक सीमित है। यह चालान को अमान्य नहीं बताता और न शिकायत का नतीजा बताता है।',
    ),
    findings,
    counterChecks: [
      plateConflict
        ? { label: bi('Plate readings compared as entered', 'दर्ज किए गए नंबरों की तुलना'), result: 'resolved', explanation: bi('The visible plate was treated as clear only after the citizen confirmed it against the supplied source.', 'दिख रहे नंबर को तभी साफ़ माना गया जब नागरिक ने उसे दिए गए स्रोत से मिलाकर पुष्ट किया।') }
        : { label: bi('Plate contradiction used', 'नंबर का विरोधाभास इस्तेमाल हुआ'), result: 'not-applicable', explanation: bi('No registration-mark finding is included in this result.', 'इस नतीजे में पंजीकरण नंबर का कोई निष्कर्ष शामिल नहीं है।') },
      familyConflict
        ? { label: bi('Vehicle classes are comparable', 'वाहन श्रेणियाँ तुलना योग्य हैं'), result: 'resolved', explanation: bi(`The confirmed broad families — ${byKey.photoFamily.value} and ${byKey.rcFamily.value} — are different.`, `पुष्ट मोटे प्रकार — ${vehicleFamilyHindi(byKey.photoFamily.value)} और ${vehicleFamilyHindi(byKey.rcFamily.value)} — अलग हैं।`) }
        : { label: bi('Vehicle-family contradiction used', 'वाहन प्रकार का विरोधाभास इस्तेमाल हुआ'), result: familySourcesClear ? 'not-applicable' : 'unresolved', explanation: familySourcesClear ? bi('No broad vehicle-family finding is included in this result.', 'इस नतीजे में वाहन के मोटे प्रकार का कोई निष्कर्ष शामिल नहीं है।') : bi('The vehicle-family sources were not clear enough for a class finding, so none was included.', 'वाहन प्रकार वाले स्रोत निष्कर्ष के लिए पर्याप्त साफ़ नहीं थे, इसलिए ऐसा कोई निष्कर्ष शामिल नहीं है।') },
      { label: bi('Record could be stale', 'रिकॉर्ड पुराना हो सकता है'), result: 'not-applicable', explanation: bi('Plate and class findings do not rely on colour or specific model data.', 'नंबर और श्रेणी के निष्कर्ष रंग या मॉडल की जानकारी पर निर्भर नहीं हैं।') },
      { label: bi('Cause of the mismatch known', 'बेमेल का कारण ज्ञात'), result: 'unresolved', explanation: bi('The product reports the contradiction but does not infer cloning, fraud or authority error.', 'उत्पाद विरोधाभास बताता है, पर क्लोनिंग, धोखाधड़ी या विभागीय ग़लती का अनुमान नहीं लगाता।') },
    ],
  };
}

/**
 * Broad vehicle families and colours are closed sets used as canonical values by
 * the comparison rules, so they are stored in English and only *displayed* in
 * the reader's language. Translating the stored value would break the rules;
 * leaving it untranslated on screen would strand a Hindi reader.
 */
const vehicleFamilies: Record<string, string> = {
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

function vehicleFamilyHindi(value: string): string {
  return vehicleFamilies[value] ?? value.toLowerCase();
}

/** Display-only label for a canonical vehicle-family value. */
export function vehicleFamilyLabel(value: string, language: Language): string {
  if (language === 'en') return value;
  return vehicleFamilies[value] ?? value;
}

/** Display-only label for a canonical colour value. */
export function colourLabel(value: string, language: Language): string {
  if (language === 'en') return value;
  return colours[value] ?? value;
}

function pendingAssessment(explanation: Bilingual): Assessment {
  return {
    outcome: 'review',
    eyebrow: bi('Confirmation required', 'पुष्टि ज़रूरी'),
    headline: bi('The comparison has not run yet.', 'तुलना अभी चली नहीं है।'),
    explanation,
    findings: [],
    counterChecks: [],
  };
}

function noGroundAssessment(): Assessment {
  return {
    outcome: 'none',
    eyebrow: bi('No objective ground found', 'कोई वस्तुनिष्ठ आधार नहीं मिला'),
    headline: bi('These checks found no supported mismatch.', 'इन जाँचों में बेमेल की पुष्टि नहीं हुई।'),
    explanation: bi(
      'This does not mean the challan is valid. It only means this tool found no supported objective mismatch in the supplied fields.',
      'इसका मतलब यह नहीं कि चालान सही है। इसका मतलब सिर्फ़ इतना है कि दिए गए फ़ील्ड में इस टूल को कोई प्रमाणित बेमेल नहीं मिला।',
    ),
    findings: [],
    counterChecks: [{
      label: bi('Confirmed record fields compared', 'पुष्ट रिकॉर्ड फ़ील्ड की तुलना हुई'),
      result: 'resolved',
      explanation: bi('No supported contradiction was found under the narrow rules.', 'सीमित नियमों के तहत कोई प्रमाणित विरोधाभास नहीं मिला।'),
    }],
  };
}

/**
 * CMVR Rule 167 as amended by G.S.R. 48(E) took effect on this date. Challans
 * issued earlier fall under a different clock, so the 45-day estimate is only
 * calculated for issue dates on or after it. Every screen that shows the clock
 * asks this one function rather than repeating the date.
 */
export const RULE_167_EFFECTIVE_FROM = '2026-01-21';
export const RULE_167_WINDOW_DAYS = 45;

/** Asia/Kolkata has a fixed UTC+05:30 offset throughout this rule window. */
export function indiaDate(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function ruleClockApplies(issueDate: string, now = new Date()): boolean {
  return isValidIsoDate(issueDate) && issueDate >= RULE_167_EFFECTIVE_FROM && issueDate <= indiaDate(now);
}

export function addCalendarDays(date: string, days: number): string {
  if (!isValidIsoDate(date)) throw new Error('Expected a valid YYYY-MM-DD calendar date.');
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return false;
  const value = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(value.getTime()) && value.toISOString().slice(0, 10) === date;
}

export function formatDate(date: string, language: Language = 'en'): string {
  if (!isValidIsoDate(date)) return language === 'hi' ? 'तारीख़ पुष्ट नहीं' : 'Date not confirmed';
  return new Intl.DateTimeFormat(localeTag[language], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${date}T00:00:00.000Z`));
}

export function deadlineFor(caseFile: DemoCase, today = new Date()): { date: string; daysLeft: number; status: 'open' | 'today' | 'passed' } {
  const date = addCalendarDays(caseFile.issueDate, RULE_167_WINDOW_DAYS);
  const deadline = Date.parse(date);
  const now = Date.parse(indiaDate(today));
  const daysLeft = Math.ceil((deadline - now) / 86_400_000);
  return { date, daysLeft, status: daysLeft > 0 ? 'open' : daysLeft === 0 ? 'today' : 'passed' };
}
