import { localId } from './local-id.ts';
import { bi } from './i18n.ts';
import { isValidIsoDate } from './evidence-input.ts';
import type { DemoCase, ManualCaseInput, ManualCaseKind, ManualCaseSource } from './case-types.ts';

const NOT_EXTRACTED = bi('Not extracted', 'नहीं निकला');

/**
 * Builds a citizen case for either comparison type. Every decisive fact starts
 * `unreviewed`, whatever its origin: an AI-extracted value is still a guess
 * until the citizen has checked it against the original. Files are optional —
 * a citizen reading a paper challan can type the fields directly — so document
 * names may be empty.
 */
export function buildManualCase(
  kind: ManualCaseKind,
  input: ManualCaseInput,
  documentNames: string[],
  source: ManualCaseSource = 'manual',
): DemoCase {
  const value = (entry: string | null | undefined) => entry?.trim() ?? '';
  const story =
    source === 'ai'
      ? bi(
          'Observable fields extracted from the supplied documents. Every decisive value must be checked against the original before comparison.',
          'दिए गए दस्तावेज़ों से निकाले गए दिखने वाले फ़ील्ड। तुलना से पहले हर निर्णायक मान मूल दस्तावेज़ से मिलाना ज़रूरी है।',
        )
      : bi(
          'A local workspace for entering only the observable comparison fields. Nothing typed here leaves this browser.',
          'सिर्फ़ दिखने वाले तुलना फ़ील्ड भरने के लिए स्थानीय कार्यक्षेत्र। यहाँ लिखा कुछ भी इस ब्राउज़र से बाहर नहीं जाता।',
        );
  const base = {
    id: `CJ-LOCAL-${localId().slice(0, 8).toUpperCase()}`,
    entryMethod: source,
    story,
    issueDate: isValidIsoDate(value(input.issueDate)) ? value(input.issueDate) : '',
    jurisdiction: bi('State procedure must be confirmed', 'राज्य की प्रक्रिया पुष्ट करना ज़रूरी'),
    challanNumber: value(input.challanNumber),
    amount: value(input.amount),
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
        {
          key: 'challanA',
          label: bi('First challan number', 'पहला चालान नंबर'),
          value: '',
          source: 'challan',
          sourceLabel: bi('First challan · heading', 'पहला चालान · शीर्षक'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Copy the challan number exactly as printed on the first record.',
            'पहले रिकॉर्ड पर छपा चालान नंबर हूबहू लिखें।',
          ),
        },
        {
          key: 'challanB',
          label: bi('Second challan number', 'दूसरा चालान नंबर'),
          value: '',
          source: 'second-challan',
          sourceLabel: bi('Second challan · heading', 'दूसरा चालान · शीर्षक'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Copy the second number independently. Formatting alone does not establish a second notice.',
            'दूसरे चालान से उसका नंबर अलग से लिखें। सिर्फ़ लिखावट में अंतर से दो अलग चालान साबित नहीं होते।',
          ),
        },
        {
          key: 'captureA',
          label: bi('Capture or image ID · first', 'कैप्चर या फ़ोटो आईडी · पहला चालान'),
          value: '',
          source: 'challan',
          sourceLabel: bi('First challan · evidence metadata', 'पहला चालान · साक्ष्य मेटाडेटा'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Use the image or capture ID printed with the evidence. If absent, leave it blank and mark unclear.',
            'सबूत के साथ छपी फ़ोटो या कैप्चर आईडी भरें। आईडी न हो तो ख़ाली छोड़ें और अस्पष्ट चुनें।',
          ),
        },
        {
          key: 'captureB',
          label: bi('Capture or image ID · second', 'कैप्चर या फ़ोटो आईडी · दूसरा चालान'),
          value: '',
          source: 'second-challan',
          sourceLabel: bi('Second challan · evidence metadata', 'दूसरा चालान · साक्ष्य मेटाडेटा'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Check the second image ID. A camera code or challan number cannot establish a shared capture.',
            'दूसरी फ़ोटो की आईडी जाँचें। सिर्फ़ कैमरा कोड या चालान नंबर से एक ही फ़ोटो की पुष्टि नहीं होती।',
          ),
        },
        {
          key: 'eventA',
          label: bi('Capture details · first notice', 'घटना का विवरण · पहला चालान'),
          value: '',
          source: 'challan',
          sourceLabel: bi('First challan · event fields', 'पहला चालान · घटना फ़ील्ड'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Use the date and time of the incident, the camera or location code and the stated amount.',
            'घटना की तारीख़ और समय, कैमरा या स्थान कोड और दर्ज राशि भरें।',
          ),
        },
        {
          key: 'eventB',
          label: bi('Capture details · second notice', 'घटना का विवरण · दूसरा चालान'),
          value: '',
          source: 'second-challan',
          sourceLabel: bi('Second challan · event fields', 'दूसरा चालान · घटना फ़ील्ड'),
          clarity: 'unreviewed',
          decisive: true,
          help: bi(
            'Check all four details against the second notice. Mark unclear if a detail is missing.',
            'चारों विवरण दूसरे चालान से मिलाएँ। कोई जानकारी न मिले तो अस्पष्ट चुनें।',
          ),
        },
      ],
    };
  }

  return {
    ...base,
    kind: 'manual',
    title: bi('Citizen-supplied document comparison', 'नागरिक द्वारा दिए दस्तावेज़ों की तुलना'),
    shortTitle: bi('Your local case', 'आपका स्थानीय केस'),
    facts: [
      {
        key: 'recordPlate',
        label: bi('Registration on challan', 'चालान पर पंजीकरण नंबर'),
        value: value(input.recordPlate),
        source: 'challan',
        sourceLabel: bi('Challan · printed registration field', 'चालान · छपा पंजीकरण फ़ील्ड'),
        clarity: 'unreviewed',
        decisive: true,
        help: bi('Check every character against the original document.', 'हर अक्षर और अंक मूल दस्तावेज़ से मिलाएँ।'),
      },
      {
        key: 'photoPlate',
        label: bi('Plate visible in photograph', 'फोटो में दिख रहा नंबर'),
        value: value(input.photoPlate),
        source: 'photo',
        sourceLabel: bi('Evidence image', 'साक्ष्य छवि'),
        clarity: 'unreviewed',
        decisive: true,
        help: bi(
          'If the plate is partly hidden, leave it blank and mark unclear.',
          'नंबर पूरा न दिखे तो ख़ाली छोड़ें और अस्पष्ट चुनें।',
        ),
      },
      {
        key: 'rcPlate',
        label: bi('Registration on vehicle record', 'वाहन रिकॉर्ड पर पंजीकरण नंबर'),
        value: value(input.rcPlate),
        source: 'vehicle',
        sourceLabel: bi('Vehicle record', 'वाहन रिकॉर्ड'),
        clarity: 'unreviewed',
        decisive: true,
        help: bi(
          'Check every character against the registration certificate.',
          'हर अक्षर पंजीकरण प्रमाणपत्र से मिलाएँ।',
        ),
      },
      {
        key: 'photoFamily',
        label: bi('Vehicle type in photo', 'फोटो में वाहन का प्रकार'),
        value: value(input.photoFamily) || 'Unknown',
        source: 'photo',
        sourceLabel: bi('Evidence image · full frame', 'साक्ष्य छवि · पूरा फ़्रेम'),
        clarity: 'unreviewed',
        decisive: true,
        help: bi(
          'Choose the vehicle type visible in the photo. If you cannot tell, choose Unknown.',
          'फ़ोटो में दिख रहा वाहन का प्रकार चुनें। पहचान न हो पाए तो “अज्ञात” चुनें।',
        ),
      },
      {
        key: 'rcFamily',
        label: bi('Vehicle type on record', 'रिकॉर्ड पर वाहन का प्रकार'),
        value: value(input.rcFamily) || 'Unknown',
        source: 'vehicle',
        sourceLabel: bi('Vehicle record · class field', 'वाहन रिकॉर्ड · श्रेणी फ़ील्ड'),
        clarity: 'unreviewed',
        decisive: true,
        help: bi('Choose the vehicle type listed on the record.', 'रिकॉर्ड में दर्ज वाहन का प्रकार चुनें।'),
      },
    ],
  };
}
