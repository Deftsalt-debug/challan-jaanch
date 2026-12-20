import {
  OFFICIAL_ECHALLAN_URL,
  CYBERCRIME_REPORT_URL,
  CYBERCRIME_SUSPECT_URL,
  CHAKSHU_URL,
} from './safety-links.ts';
export {
  OFFICIAL_ECHALLAN_URL,
  CYBERCRIME_REPORT_URL,
  CYBERCRIME_SUSPECT_URL,
  CHAKSHU_URL,
  CERT_IN_ECHALLAN_ADVISORY_URL,
  officialSafetyUrls,
} from './safety-links.ts';
import type { Bilingual } from './i18n.ts';
import { bi } from './i18n.ts';

export type ScamChannel = 'whatsapp' | 'sms' | 'call' | 'email' | 'other';
export type ScamOutcome = 'danger' | 'suspicious' | 'unverified';
export type ScamTrack = 'emergency' | 'report-attempt' | 'verify';

export interface ScamInput {
  message: string;
  channel: ScamChannel;
  clicked: boolean;
  downloaded: boolean;
  installed: boolean;
  grantedPermissions: boolean;
  paid: boolean;
  sharedCredentials: boolean;
}

export interface ScamSignal {
  id: string;
  severity: 'critical' | 'caution';
  title: Bilingual;
  detail: Bilingual;
}

export interface InspectedDestination {
  raw: string;
  display: string;
  hostname: string;
  classification: 'official' | 'government' | 'lookalike' | 'unverified';
  explanation: Bilingual;
}

export interface ScamAssessment {
  outcome: ScamOutcome;
  track: ScamTrack;
  eyebrow: Bilingual;
  headline: Bilingual;
  explanation: Bilingual;
  signals: ScamSignal[];
  destinations: InspectedDestination[];
}

export interface SafetyLink {
  url: string;
  label: Bilingual;
  purpose: Bilingual;
}

function exposed(input: ScamInput): boolean {
  return Boolean(input.installed || input.grantedPermissions || input.paid || input.sharedCredentials);
}

function telecomAttempt(channel: ScamChannel): boolean {
  return channel === 'call' || channel === 'sms' || channel === 'whatsapp';
}

/** Use the same fixed destinations in the interface and the copied plan. */
export function safetyLinks(input: ScamInput): SafetyLink[] {
  const verify = {
    url: OFFICIAL_ECHALLAN_URL,
    purpose: bi('Check the record', 'रिकॉर्ड जाँचें'),
    label: bi('Open official eChallan', 'आधिकारिक ई-चालान खोलें'),
  };
  if (exposed(input))
    return [
      {
        url: CYBERCRIME_REPORT_URL,
        purpose: bi('Report an incident', 'घटना की शिकायत'),
        label: bi('Report a crime on the national portal', 'राष्ट्रीय पोर्टल पर अपराध की शिकायत करें'),
      },
      { ...verify, purpose: bi('After securing your accounts', 'खाते सुरक्षित करने के बाद') },
    ];

  const links = [verify];
  if (telecomAttempt(input.channel))
    links.push({
      url: CHAKSHU_URL,
      purpose: bi('Suspicious call, SMS or WhatsApp', 'संदिग्ध कॉल, SMS या WhatsApp'),
      label: bi('Report the attempt to Chakshu', 'चक्षु पर संदिग्ध संदेश या कॉल की सूचना दें'),
    });
  links.push({
    url: CYBERCRIME_SUSPECT_URL,
    purpose: bi('Suspect Data on the national portal', 'राष्ट्रीय पोर्टल पर Suspect Data'),
    label: bi('Report a suspect to I4C', 'I4C को संदिग्ध पते या नंबर की सूचना दें'),
  });
  return links;
}

const officialHosts = new Map<string, Bilingual>([
  [
    'echallan.parivahan.gov.in',
    bi(
      'The host matches national eChallan. The sender, full link and requested action are still unverified.',
      'पता राष्ट्रीय ई-चालान सेवा से मेल खाता है। भेजने वाले, पूरे लिंक या माँगी गई कार्रवाई की पुष्टि नहीं हुई है।',
    ),
  ],
  [
    'echallan.parivahan.nic.in',
    bi(
      'The host matches NextGen eChallan. Open it independently to check the record.',
      'पता NextGen ई-चालान सेवा से मेल खाता है। रिकॉर्ड जाँचने के लिए सेवा ख़ुद अलग से खोलें।',
    ),
  ],
  [
    'mparivahan.parivahan.gov.in',
    bi(
      'The host matches mParivahan. This does not tell you who sent the message.',
      'पता mParivahan से मेल खाता है। इससे भेजने वाले की पहचान की पुष्टि नहीं होती।',
    ),
  ],
]);

// A government suffix is a text observation. No ownership, sender or destination is authenticated.
const governmentSuffixes = ['.gov.in', '.nic.in'];

/**
 * A handle identifies a payment address, not its owner or legitimacy. Legitimate
 * challan services can accept UPI too. Flag independent verification without
 * labelling every handle personal or fraudulent. The closed suffix list keeps
 * ordinary email addresses out of this signal.
 */
const upiHandles = [
  'upi',
  'ybl',
  'ibl',
  'axl',
  'apl',
  'yapl',
  'rapl',
  'okaxis',
  'oksbi',
  'okicici',
  'okhdfcbank',
  'paytm',
  'ptyes',
  'ptaxis',
  'pthdfc',
  'ptsbi',
  'axisbank',
  'sbi',
  'icici',
  'hdfcbank',
  'kotak',
  'yesbank',
  'jio',
  'airtel',
  'freecharge',
  'waaxis',
  'wahdfcbank',
  'waicici',
  'wasbi',
  'barodampay',
  'idfcbank',
  'indus',
  'federal',
  'cnrb',
  'boi',
  'pnb',
  'unionbank',
  'iob',
  'rbl',
  'aubank',
  'ikwik',
  'amazonpay',
  'slice',
  'fam',
  'naviaxis',
  'superyes',
  'abfspay',
];
const upiHandlePattern = new RegExp(
  `(?<![\\w.-])[a-z0-9][a-z0-9._-]{1,48}@(?:${upiHandles.join('|')})(?![\\w-]|\\.[\\w-])`,
  'giu',
);

const shortenerHosts = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'goo.gl',
  'is.gd',
]);
const impersonationWords = [
  'challan',
  'echallan',
  'parivahan',
  'mparivahan',
  'vahan',
  'trafficpolice',
  'traffic-police',
];

function stripTrailingPunctuation(value: string): string {
  return value.replace(/[),.;!?\]}>'”’।॥…]+$/u, '');
}

function extractDestinations(message: string): InspectedDestination[] {
  const matches =
    message.match(
      /(?:https?:\/\/|www\.)[^\s<>{}\[\]"'।॥]+|(?<![@\w/.])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?![\w@])(?::\d{1,5})?(?:\/[^\s<>{}\[\]"'।॥]*)?/giu,
    ) ?? [];
  const seen = new Set<string>();
  const destinations: InspectedDestination[] = [];

  for (const match of matches) {
    const raw = stripTrailingPunctuation(match);
    // Bare attachment names are not websites. The APK rule still checks the original message.
    if (!/^(?:https?:\/\/|www\.)/iu.test(raw) && /^[^/]+\.(?:pdf|jpe?g|png|apk)$/iu.test(raw)) continue;
    if (seen.has(raw)) continue;
    seen.add(raw);
    try {
      const parsed = new URL(/^https?:\/\//iu.test(raw) ? raw : `https://${raw}`);
      const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
      const display = parsed.host;
      const address = `${hostname}${parsed.pathname}`.toLowerCase();
      const looksOfficial =
        /(?:^|[^a-z])rto/u.test(address) || impersonationWords.some((word) => address.includes(word));
      // A scheme inferred for parsing, a non-standard port or user info cannot identify a service.
      const authority = raw.match(/^https:\/\/([^/?#]+)/iu)?.[1]?.toLowerCase();
      const plainHttps = authority === hostname || authority === `${hostname}:443`;
      const governmentSuffix = governmentSuffixes.some(
        (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length,
      );
      const known = plainHttps ? officialHosts.get(hostname) : undefined;
      const classification = known
        ? 'official'
        : governmentSuffix
          ? plainHttps
            ? 'government'
            : 'unverified'
          : looksOfficial
            ? 'lookalike'
            : 'unverified';
      destinations.push({
        raw,
        display,
        hostname,
        classification,
        explanation:
          known ??
          (classification === 'government'
            ? bi(
                'The host has a government domain suffix. Open the service separately to check the record and the requested action.',
                'इस पते के अंत में सरकारी डोमेन है। रिकॉर्ड और माँगी गई कार्रवाई की जाँच के लिए सेवा अलग से खोलें।',
              )
            : governmentSuffix
              ? bi(
                  'The text has a government suffix but lacks a plain HTTPS address. Open the service independently.',
                  'पते में सरकारी डोमेन है, पर सामान्य HTTPS पता नहीं दिखता। सेवा ख़ुद अलग से खोलें।',
                )
              : looksOfficial
                ? bi(
                    'Uses transport or challan wording outside the recognised government services.',
                    'पहचानी गई सरकारी सेवाओं से अलग इस पते में परिवहन या चालान जैसे शब्द हैं।',
                  )
                : bi(
                    'This checker does not recognise the destination. Verify it independently.',
                    'यह पता जाँचकर्ता की सूची में नहीं है। इसकी अलग से पुष्टि करें।',
                  )),
      });
    } catch {
      // Malformed text is not rendered as a destination. Other message signals still apply.
    }
  }
  return destinations;
}

function addSignal(signals: ScamSignal[], signal: ScamSignal) {
  if (!signals.some((entry) => entry.id === signal.id)) signals.push(signal);
}

const credentialWord =
  /\b(?:otp|one[- ]time (?:password|code)|pin|cvv|card number|password|passcode)\b|ओ\s*टी\s*पी|पिन|सीवीवी|कार्ड\s*नंबर|पासवर्ड/iu;
const requestWord =
  /\b(?:ask(?:s|ed|ing)?|shar(?:e|ed|ing)|give|gave|tell|enter|send|forward|provide|reply|submit|type|confirm|verify|disclose|read (?:out|me)|text me|what(?: is|['’]s) your|bata(?:o|iye|ye|na)?|bhej(?:o|na|iye|en)?|bol(?:o|iye|na)|dena|daal(?:o|na)|karo|do)\b|बता|बोल|भेज|साझा|शेयर|फॉरवर्ड|दर्ज|डाल|भरें|देना|दीजिए|दें|दो|माँग|मांग|पूछ|लिखें|आपका.{0,16}क्या है/iu;

// Remove only negated actions, keeping other instructions in the same message visible.
// A standalone Hindi न must not consume the final letter of पिन in “पिन बताओ”.
const warningActions = [
  /\b(?:never|do not|don['’]?t|will not|won['’]?t)\s+ask\s+you\s+(?:to|for)\s+(?:share|send|provide|disclose|give|tell|enter)\b/giu,
  /\b(?:never|do not|don['’]?t)\s+(?:share|give|send|tell|disclose)\s+(?:or|and)\s+(?:share|give|send|tell|disclose)\b/giu,
  /\beven if (?:someone|they|a caller|anyone|we) asks?\b/giu,
  /\b(?:never|do not|don['’]?t|cannot|will not|won['’]?t)\s+(?:ever\s+)?(?:ask|share|give|tell|enter|send|forward|provide|reply|submit|type|confirm|verify|disclose|read out|text me)\b/giu,
  /(?:साझा|शेयर|फॉरवर्ड|दर्ज)\s*(?:न|ना|मत|नहीं)\s*कर[\p{L}\p{M}]*/gu,
  /(?:साझा|शेयर|फॉरवर्ड)\s+करने\s+से\s+बच[\p{L}\p{M}]*/gu,
  /(?<![\p{L}\p{M}])(?:न|ना|मत|नहीं)\s+(?:बता|बोल|भेज|दे|दो|डाल|माँग|मांग|पूछ)[\p{L}\p{M}]*/gu,
  /(?:बता|बोल|भेज|माँग|मांग|पूछ)[\p{L}\p{M}]*\s+नहीं/gu,
  /\b(?:share|send|forward)\s+(?:mat|nahi|na)\s+kar\w*\b|\b(?:mat|nahi|na)\s+(?:share|send|forward)\s+kar\w*\b|\b(?:mat|nahi|na)\s+(?:bata|bhej|bol|dena)\w*\b/giu,
];

function credentialSignal(message: string): 'request' | 'mention' | undefined {
  let mentioned = false;
  const text = message.replace(/ओ\.\s*टी\.\s*पी\.?|\bo\.\s*t\.\s*p\b\.?/giu, ' OTP ');
  for (const clause of text.split(/[.!?।॥;\n]+/u)) {
    if (!credentialWord.test(clause)) continue;
    const remaining = warningActions.reduce((text, pattern) => text.replace(pattern, ' '), clause);
    if (requestWord.test(remaining)) return 'request';
    if (remaining === clause) mentioned = true;
  }
  return mentioned ? 'mention' : undefined;
}

// Remove only the specific action covered by a warning. An instruction later
// in the same sentence, including a different device action, still counts.
const deviceWarnings = [
  /\b(?:never|do not|don['’]?t)\s+(?:download|install|open|use)(?: or (?:download|install|open|use))?\s+(?:(?:an?|the|any|unknown|suspicious|this|android|traffic|challan)\s+)*(?:apks?|apps?|update|m-?parivahan|anydesk|teamviewer|quicksupport)\b(?: or (?:apks?|apps?))?(?: files?)?(?: from unknown sources?)?/giu,
  /\b(?:never|do not|don['’]?t)\s+(?:share (?:your |the )?screen|(?:grant|allow|give|provide|enable|start) (?:anyone )?(?:remote[- ](?:access|control)|screen[- ]sharing))\b/giu,
  /(?:ऐप|एप|एपीके|APK|AnyDesk|TeamViewer)\s*(?:इंस्ट[ॉा]ल|डाउनलोड)\s*(?:न|ना|मत|नहीं)\s*कर[\p{L}\p{M}]*/giu,
  /(?:स्क्रीन\s*(?:शेयर|साझा)|रिमोट\s*(?:एक्सेस|कंट्रोल))\s*(?:न|ना|मत|नहीं)\s*(?:कर|दे|दें|दो)[\p{L}\p{M}]*/gu,
  /\bscreen share (?:mat|na|nahi) kar\w*\b/giu,
];

const paymentReferences = [
  /\b(?:pay now|pay immediately|payment link|send (?:the )?money|upi (?:id|address|payment|transfer|collect)|phonepe|paytm|google pay|gpay)\b|\bupi:\/\/pay\b/iu,
  /\b(?:pay(?:ment)?|send|transfer|deposit)\s+(?:by|via|through|using|to|with)\s+upi\b|\bupi se pay\b|(?:UPI|यूपीआई)\s*(?:से|पर|द्वारा)\s*(?:भुगतान|पैस|जमा|भेज)|यूपीआई\s*आईडी/iu,
  /\bscan (?:the |this |that |attached |given )?qr\b|(?:क्यू\s*आर|\bQR\b)\s*(?:कोड|code)?\s*(?:स्कैन|scan)/iu,
  /(?:₹|\b(?:rs\.?|inr)|रु\.?)\s*\p{Nd}|\p{Nd}\s*(?:रुपये|रुपए|रु\.?|inr\b|rs\b)/iu,
  /\b(?:abhi\s+)?pais(?:a|e)\s+(?:abhi\s+)?bhej\w*\b|भुगतान\s*(?:अभी\s*)?कर|अभी\s*भुगतान|भुगतान\s*लिंक|पैसे\s*(?:भेज|जमा)/iu,
];

export function inspectChallanMessage(input: ScamInput): ScamAssessment {
  const message = input.message.normalize('NFKC');
  const destinations = extractDestinations(message);
  const signals: ScamSignal[] = [];

  if (
    input.channel === 'whatsapp' &&
    /\b(?:challan|e-?challan|rto|parivahan|traffic police)\b|चालान|परिवहन|यातायात|आरटीओ/iu.test(message)
  ) {
    addSignal(signals, {
      id: 'whatsapp-challan',
      severity: 'caution',
      title: bi('Unexpected challan over WhatsApp', 'WhatsApp पर अचानक आया चालान'),
      detail: bi(
        'Current government cyber guidance warns about fake RTO and Parivahan messages distributed through WhatsApp. Verify independently rather than continuing in the chat.',
        'सरकारी साइबर सलाह में WhatsApp पर भेजे जा रहे नकली RTO और परिवहन संदेशों की चेतावनी है। चैट में आगे बढ़ने के बजाय अलग से जाँच करें।',
      ),
    });
  }

  // Carry “never” over a short list of linked actions, never across a new clause.
  const actions = message
    .replace(/\b(?:never|do not|don['’]?t|will not|won['’]?t) (?:ask you to|need to|have to) /giu, 'never ')
    .replace(
      /\b(never|do not|don['’]?t) ((?:share|send|install|download|enter) (?:(?:your|any|this|an?|the) )?(?:otp|pin|password|screen|apks?|apps?) or) (?=(?:share|send|install|download|enter|use|give|grant|allow|provide)\b)/giu,
      '$1 $2 $1 ',
    )
    .replace(
      /(स्क्रीन\s*(?:शेयर|साझा))\s+या\s+(?=(?:OTP|PIN|ओटीपी|पिन)\s+(?:शेयर|साझा)\s+(?:न|ना|मत|नहीं)\s+कर)/giu,
      '$1 न करें या ',
    );
  const appText = deviceWarnings.reduce((text, pattern) => text.replace(pattern, ' '), actions);
  if (
    /\bapks?\b|android\s+(?:package|app)|install\s+(?:(?:this|the|an?)\s+)?(?:(?:traffic\s+)?challan\s+)?(?:app|update|m-?parivahan)\b|(?:enable|allow|install from)\s+unknown\s+sources?|(?:ऐप|एप|एपीके)\s*(?:इंस्ट[ॉा]ल|डाउनलोड)|इंस्ट[ॉा]ल\s*कर|अनजान\s*स्रोत.{0,20}अनुमति/iu.test(
      appText,
    )
  ) {
    addSignal(signals, {
      id: 'apk',
      severity: 'critical',
      title: bi('App or APK installation request', 'ऐप या APK इंस्टॉल करने की माँग'),
      detail: bi(
        'Government cyber advisories warn about fake RTO/Parivahan APKs sent through messages. Do not download, upload, or install the file.',
        'सरकारी साइबर सलाह में संदेशों से भेजे जा रहे नकली RTO/परिवहन APK की चेतावनी है। फ़ाइल को डाउनलोड, अपलोड या इंस्टॉल न करें।',
      ),
    });
  }
  if (
    /\b(?:download|view|open)\b.{0,45}\breceipt\b.{0,45}\blink\b|\blink\b.{0,45}\b(?:download|view|open)\b.{0,45}\breceipt\b|लिंक.{0,50}रसीद|रसीद.{0,50}लिंक/iu.test(
      message,
    )
  ) {
    addSignal(signals, {
      id: 'receipt-link',
      severity: 'caution',
      title: bi('A link offers a receipt', 'लिंक से रसीद लेने का सुझाव'),
      detail: bi(
        'Get the receipt from the original service independently. Do not download an attachment or app to check a challan.',
        'मूल सेवा ख़ुद खोलकर रसीद लें। चालान जाँचने के लिए संदेश की फ़ाइल या ऐप डाउनलोड न करें।',
      ),
    });
  }
  const credential = credentialSignal(appText);
  if (credential === 'request') {
    addSignal(signals, {
      id: 'credentials',
      severity: 'critical',
      title: bi(
        'A code, password or card details may have been requested or shared',
        'कोड, पासवर्ड या कार्ड की जानकारी माँगने या बताने का संकेत',
      ),
      detail: bi(
        'Never give a caller or sender an OTP, PIN, password, card number or CVV. Verify only on a service you opened independently.',
        'कॉल या संदेश पर OTP, PIN, पासवर्ड, कार्ड नंबर या CVV कभी न बताएँ। ज़रूरी पुष्टि सिर्फ़ उस सेवा पर करें जिसे आपने ख़ुद अलग से खोला है।',
      ),
    });
  } else if (credential === 'mention') {
    addSignal(signals, {
      id: 'credential-mention',
      severity: 'caution',
      title: bi('A login or payment secret is mentioned', 'लॉगिन या भुगतान की गोपनीय जानकारी का ज़िक्र'),
      detail: bi(
        'A mention alone cannot establish a request. Do not share an OTP, PIN or password with anyone.',
        'सिर्फ़ ज़िक्र होने से यह तय नहीं होता कि जानकारी माँगी गई है। किसी को भी OTP, PIN या पासवर्ड न बताएँ।',
      ),
    });
  }
  if (
    /\b(?:anydesk|teamviewer|quicksupport|remote[- ](?:access|control)|screen[- ](?:share|sharing)|shar(?:e|ed|ing) (?:(?:my|your|the) )?screen|took control of my phone)\b|स्क्रीन\s*(?:शेयर|साझा)|रिमोट\s*(?:एक्सेस|कंट्रोल)/iu.test(
      appText,
    )
  ) {
    addSignal(signals, {
      id: 'remote-access',
      severity: 'critical',
      title: bi('Screen sharing or remote access', 'स्क्रीन साझा करने या रिमोट एक्सेस का ज़िक्र'),
      detail: bi(
        'Do not install remote-control software or let a caller view or control the device used for banking.',
        'रिमोट कंट्रोल ऐप इंस्टॉल न करें और बैंकिंग वाले फ़ोन को किसी कॉल करने वाले को देखने या चलाने न दें।',
      ),
    });
  }
  if (paymentReferences.some((pattern) => pattern.test(message))) {
    addSignal(signals, {
      id: 'direct-payment',
      severity: 'caution',
      title: bi('Payment or QR details', 'भुगतान या QR कोड का ज़िक्र'),
      detail: bi(
        'An amount alone cannot establish a payment request. Check the official service separately before paying. Avoid links and QR codes sent in messages.',
        'सिर्फ़ राशि लिखी होने से भुगतान की माँग साबित नहीं होती। पैसे देने से पहले आधिकारिक सेवा अलग से जाँचें। संदेश में मिले लिंक या QR कोड का इस्तेमाल न करें।',
      ),
    });
  }
  const upiHandle = message.match(upiHandlePattern)?.[0];
  if (upiHandle) {
    addSignal(signals, {
      id: 'upi-handle',
      severity: 'caution',
      title: bi('UPI address needs independent verification', 'UPI पते की अलग से पुष्टि ज़रूरी है'),
      detail: bi(
        `The message contains ${upiHandle}. A handle alone cannot identify its owner or prove fraud. Open the issuing service independently to check the payment route.`,
        `संदेश में ${upiHandle} है। केवल पते से मालिक की पहचान या ठगी साबित नहीं होती। भुगतान का तरीका जाँचने के लिए जारी करने वाले विभाग की सेवा अलग से खोलें।`,
      ),
    });
  }
  if (
    /\b(?:arrest|warrant|licen[cs]e (?:will be )?(?:blocked|suspended|cancelled)|vehicle (?:will be )?seized|final warning|within \p{Nd}+ (?:min(?:ute)?s?|hours?)|pay today|immediately|urgent|jaldi|abhi (?:pay|bhej\w*))\b|गिरफ़्तार|गिरफ्तार|वारंट|लाइसेंस\s*(?:रद्द|निलंबित|ब्लॉक)|वाहन\s*ज़ब्त|वाहन\s*जब्त|अंतिम\s*चेतावनी|\p{Nd}+\s*(?:मिनट|घंटे?)\s*(?:में|के\s*अंदर)|आज\s*ही|तुरंत|जल्दी\s*कर/iu.test(
      message,
    )
  ) {
    addSignal(signals, {
      id: 'threat',
      severity: 'caution',
      title: bi('Threat or artificial urgency', 'धमकी या बनावटी जल्दबाज़ी'),
      detail: bi(
        'Pressure and threats are used to stop people from independently checking a claim.',
        'दबाव और धमकी इसलिए दी जाती है ताकि आप अलग से जाँच न कर सकें।',
      ),
    });
  }

  for (const destination of destinations) {
    if (destination.classification === 'lookalike') {
      addSignal(signals, {
        id: `lookalike-${destination.hostname}`,
        severity: 'critical',
        title: bi('Possible lookalike address', 'असली जैसा दिखने वाला संदिग्ध पता'),
        detail: bi(
          `${destination.hostname} is not a recognised official transport-service hostname. Do not open it from the message.`,
          `${destination.hostname} कोई मान्यता प्राप्त आधिकारिक परिवहन पता नहीं है। इसे संदेश से न खोलें।`,
        ),
      });
    } else if (destination.classification === 'unverified') {
      addSignal(signals, {
        id: `unverified-${destination.hostname}`,
        severity: 'caution',
        title: bi('Unverified destination', 'अपुष्ट पता'),
        detail: bi(
          `${destination.hostname} could not be verified as a standard official address. Open a known government service yourself.`,
          `${destination.hostname} इस जाँचकर्ता की छोटी आधिकारिक सूची से बाहर है। इससे धोखाधड़ी साबित नहीं होती; सरकारी सेवा अलग से खोलकर जाँचें।`,
        ),
      });
    }
    if (/^https?:\/\/[^/?#]*@/iu.test(destination.raw)) {
      addSignal(signals, {
        id: `userinfo-${destination.hostname}`,
        severity: 'critical',
        title: bi('The address contains text before @', 'वेब पते में @ से पहले अतिरिक्त शब्द हैं'),
        detail: bi(
          'An address can show a familiar name before @ while leading elsewhere. Check the service independently.',
          'पते में @ से पहले जाना-पहचाना नाम दिख सकता है, जबकि असली वेबसाइट दूसरी हो। सेवा अलग से जाँचें।',
        ),
      });
    }
    if (destination.raw.toLowerCase().startsWith('http://')) {
      addSignal(signals, {
        id: `http-${destination.hostname}`,
        severity: 'caution',
        title: bi('Unencrypted link', 'बिना सुरक्षा वाला लिंक'),
        detail: bi(
          `${destination.hostname} uses HTTP rather than HTTPS.`,
          `${destination.hostname} HTTPS के बजाय HTTP इस्तेमाल करता है।`,
        ),
      });
    }
    if (destination.hostname.split('.').some((part) => part.startsWith('xn--'))) {
      addSignal(signals, {
        id: `punycode-${destination.hostname}`,
        severity: 'critical',
        title: bi('Encoded website name', 'कोड किया गया वेब पता'),
        detail: bi(
          'The hostname uses an internationalised-domain encoding that can conceal lookalike characters.',
          'यह पता ऐसी कोडिंग इस्तेमाल करता है जिसमें मिलते-जुलते अक्षर छिपाए जा सकते हैं।',
        ),
      });
    }
    if (shortenerHosts.has(destination.hostname)) {
      addSignal(signals, {
        id: `shortener-${destination.hostname}`,
        severity: 'caution',
        title: bi('Hidden link destination', 'छिपा हुआ लिंक पता'),
        detail: bi(
          'A shortened link conceals the final website address. Do not follow it to verify a challan.',
          'छोटा किया गया लिंक असली पता छिपा देता है। चालान जाँचने के लिए इसे न खोलें।',
        ),
      });
    }
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/u.test(destination.hostname)) {
      addSignal(signals, {
        id: `ip-${destination.hostname}`,
        severity: 'critical',
        title: bi('Raw IP address used as a website', 'वेबसाइट की जगह सीधा IP पता'),
        detail: bi(
          'A numeric IP address is not the known official eChallan hostname.',
          'अंकों वाला IP पता आधिकारिक ई-चालान का जाना-पहचाना पता नहीं है।',
        ),
      });
    }
  }

  if (input.clicked) {
    addSignal(signals, {
      id: 'clicked',
      severity: 'caution',
      title: bi('Link was opened', 'लिंक खोला जा चुका है'),
      detail: bi(
        'Close it, enter nothing, and independently verify the challan on the official service.',
        'उसे बंद करें, कुछ भी न भरें, और आधिकारिक सेवा पर अलग से चालान जाँचें।',
      ),
    });
  }
  if (input.downloaded) {
    addSignal(signals, {
      id: 'downloaded',
      severity: 'caution',
      title: bi('A file or APK was downloaded', 'फ़ाइल या APK डाउनलोड हो चुका है'),
      detail: bi(
        'Downloading is not the same as installing, but do not open the file. Record its name and remove it without granting any install prompt.',
        'डाउनलोड करना इंस्टॉल करने जैसा नहीं है, लेकिन फ़ाइल न खोलें। उसका नाम लिख लें और किसी इंस्टॉल अनुमति के बिना उसे हटा दें।',
      ),
    });
  }
  if (input.installed) {
    addSignal(signals, {
      id: 'installed',
      severity: 'critical',
      title: bi('Suspicious app may be installed', 'संदिग्ध ऐप इंस्टॉल हो सकता है'),
      detail: bi(
        'Disconnect that device from the internet. Use another device to contact your bank and 1930; do not enter new credentials on the affected device.',
        'उस फ़ोन का इंटरनेट बंद करें। बैंक और 1930 से संपर्क के लिए दूसरा फ़ोन इस्तेमाल करें; प्रभावित फ़ोन पर नया पासवर्ड या OTP न डालें।',
      ),
    });
  }
  if (input.grantedPermissions) {
    addSignal(signals, {
      id: 'permissions',
      severity: 'critical',
      title: bi(
        'Someone may still have access to your screen or phone',
        'किसी और के पास अब भी आपकी स्क्रीन या फ़ोन का एक्सेस हो सकता है',
      ),
      detail: bi(
        'SMS, Accessibility, phone, background, or VPN access can let a malicious app intercept codes or control traffic. Treat the device as potentially compromised.',
        'SMS, Accessibility, फ़ोन, बैकग्राउंड या VPN अनुमति से दुर्भावनापूर्ण ऐप कोड पकड़ सकता है या ट्रैफ़िक नियंत्रित कर सकता है। फ़ोन को संभावित रूप से प्रभावित मानें।',
      ),
    });
  }
  if (input.paid) {
    addSignal(signals, {
      id: 'paid',
      severity: 'critical',
      title: bi('Money may have been transferred', 'पैसा भेजा जा चुका हो सकता है'),
      detail: bi(
        'Call the national financial-cyber-fraud helpline 1930 immediately, contact the bank or payment provider, and preserve the transaction ID.',
        'तुरंत राष्ट्रीय साइबर वित्तीय धोखाधड़ी हेल्पलाइन 1930 पर कॉल करें, बैंक या भुगतान सेवा से संपर्क करें, और लेन-देन आईडी सुरक्षित रखें।',
      ),
    });
  }
  if (input.sharedCredentials) {
    addSignal(signals, {
      id: 'shared',
      severity: 'critical',
      title: bi('A secret or financial credential was shared', 'गोपनीय या वित्तीय जानकारी साझा हुई'),
      detail: bi(
        'From a clean device, contact the bank or provider, secure the affected accounts, and report the incident immediately.',
        'किसी सुरक्षित फ़ोन से बैंक या सेवा प्रदाता से संपर्क करें, प्रभावित खाते सुरक्षित करें, और तुरंत शिकायत दर्ज करें।',
      ),
    });
  }

  const critical = signals.filter((signal) => signal.severity === 'critical').length;
  const needsHelp = exposed(input);
  const outcome: ScamOutcome =
    critical > 0 || signals.length >= 3 ? 'danger' : signals.length > 0 ? 'suspicious' : 'unverified';
  const track: ScamTrack = needsHelp ? 'emergency' : outcome === 'unverified' ? 'verify' : 'report-attempt';

  if (outcome === 'danger') {
    return {
      outcome,
      track,
      eyebrow: needsHelp
        ? bi('Immediate response recommended', 'तुरंत कार्रवाई ज़रूरी')
        : bi('High-risk pattern detected', 'उच्च जोखिम का पैटर्न मिला'),
      headline: needsHelp
        ? bi('Act now from a clean device.', 'किसी सुरक्षित फ़ोन से अभी कार्रवाई करें।')
        : bi('Stop. Do not pay, install, or reply.', 'रुकें। भुगतान न करें, कुछ इंस्टॉल न करें, जवाब न दें।'),
      explanation: needsHelp
        ? bi(
            'Use the steps below right away. Act on what happened even if the message looks genuine.',
            'नीचे दिए क़दम तुरंत उठाएँ। संदेश असली दिखने पर भी जो हुआ उसके अनुसार कार्रवाई करें।',
          )
        : bi(
            'These warning signs call for an independent check. Only the issuing service can confirm the challan.',
            'इन संकेतों की वजह से अलग से जाँच ज़रूरी है। चालान की पुष्टि सिर्फ़ जारी करने वाला विभाग कर सकता है।',
          ),
      signals,
      destinations,
    };
  }
  if (outcome === 'suspicious') {
    return {
      outcome,
      track,
      eyebrow: bi('Suspicious pattern detected', 'संदिग्ध पैटर्न मिला'),
      headline: bi('Pause and verify independently.', 'रुकें और अलग से जाँच करें।'),
      explanation: bi(
        'Do not use the message, number, attachment, QR code, or payment link to continue. Open the official service separately.',
        'आगे बढ़ने के लिए इस संदेश, नंबर, फ़ाइल, QR कोड या भुगतान लिंक का इस्तेमाल न करें। आधिकारिक सेवा अलग से खोलें।',
      ),
      signals,
      destinations,
    };
  }
  return {
    outcome,
    track,
    eyebrow: bi('No obvious red flag found', 'कोई स्पष्ट ख़तरे का निशान नहीं मिला'),
    headline: bi('Still verify outside the message.', 'फिर भी संदेश से बाहर जाकर जाँच करें।'),
    explanation: bi(
      'This checker cannot authenticate a sender or prove that a message is safe. Independently open the official eChallan service and search there.',
      'यह जाँचकर्ता भेजने वाले की पहचान नहीं कर सकता और न यह साबित कर सकता है कि संदेश सुरक्षित है। आधिकारिक ई-चालान सेवा अलग से खोलकर वहीं खोजें।',
    ),
    signals,
    destinations,
  };
}

/** Combine independent events. Device containment must not hide a money transfer. */
export function responseSteps(input: ScamInput): Bilingual[] {
  const steps: Bilingual[] = [];
  const deviceRisk = input.installed || input.grantedPermissions;
  if (deviceRisk)
    steps.push(
      bi(
        'Disconnect the affected phone from mobile data and Wi-Fi. Stop any screen sharing or remote access. Do not use that phone for banking, reporting or entering codes.',
        'प्रभावित फ़ोन का मोबाइल डेटा और Wi-Fi बंद करें। स्क्रीन शेयरिंग या रिमोट एक्सेस चालू हो तो बंद करें। उस फ़ोन पर बैंकिंग न करें, शिकायत दर्ज न करें और कोई कोड न डालें।',
      ),
    );
  if (exposed(input)) {
    steps.push(
      bi(
        'Call 1930 immediately and notify your bank or payment provider using a trusted number. Use a different, trusted device if your phone may be compromised.',
        'तुरंत 1930 पर कॉल करें और भरोसेमंद नंबर से बैंक या भुगतान सेवा को सूचना दें। फ़ोन प्रभावित होने का शक हो तो किसी दूसरे भरोसेमंद फ़ोन का इस्तेमाल करें।',
      ),
    );
    if (input.paid)
      steps.push(
        bi(
          'Keep the transaction ID, amount, time and bank alerts. Save the complaint acknowledgement. Do not wait for a refund or reply to the sender.',
          'लेन-देन की आईडी, राशि, समय और बैंक के संदेश रखें। शिकायत की पावती सहेजें। रिफ़ंड का इंतज़ार न करें और भेजने वाले को जवाब न दें।',
        ),
      );
    if (input.paid || input.sharedCredentials)
      steps.push(
        bi(
          'From a trusted device, secure the affected accounts and change exposed passwords or PINs. Complete the complaint at cybercrime.gov.in and follow the helpline’s instructions.',
          'भरोसेमंद फ़ोन से प्रभावित खाते सुरक्षित करें और जो पासवर्ड या PIN सामने आए हों उन्हें बदलें। cybercrime.gov.in पर शिकायत पूरी करें और हेल्पलाइन के निर्देश मानें।',
        ),
      );
    if (deviceRisk) {
      steps.push(
        bi(
          'Note the app name and permissions. On the offline phone, revoke suspicious access and uninstall any suspect app in Settings. Disable unknown app installs and check Accessibility and VPN settings.',
          'ऐप का नाम और अनुमतियाँ लिख लें। ऑफ़लाइन फ़ोन की Settings में संदिग्ध अनुमतियाँ हटाएँ। संदिग्ध ऐप हो तो उसे अनइंस्टॉल करें। अनजान ऐप इंस्टॉल करने की अनुमति बंद करें और Accessibility व VPN जाँचें।',
        ),
      );
      steps.push(
        bi(
          'On Android, run Google Play Protect or a trusted security scan and apply security updates. If you are unsure the phone is clean, get trusted technical help before using it for banking.',
          'Android पर Google Play Protect या भरोसेमंद सुरक्षा जाँच चलाएँ और सुरक्षा अपडेट लगाएँ। फ़ोन सुरक्षित है या नहीं, इस पर शक हो तो बैंकिंग से पहले भरोसेमंद तकनीकी मदद लें।',
        ),
      );
      if (!input.paid && !input.sharedCredentials)
        steps.push(
          bi(
            'Use a different, trusted device to change affected passwords and UPI PINs. Report the incident at cybercrime.gov.in and keep the acknowledgement.',
            'दूसरे भरोसेमंद फ़ोन से प्रभावित पासवर्ड और UPI PIN बदलें। cybercrime.gov.in पर घटना की शिकायत करें और पावती रखें।',
          ),
        );
    }
    if (input.downloaded && !input.installed)
      steps.push(
        bi(
          'Do not open the downloaded file. Note its name and remove it from Downloads.',
          'डाउनलोड की गई फ़ाइल न खोलें। उसका नाम लिखकर उसे Downloads से हटा दें।',
        ),
      );
    steps.push(
      bi(
        'Preserve the original message, sender, screenshots and timestamps privately. Monitor your accounts for unfamiliar transactions.',
        'मूल संदेश, भेजने वाले की जानकारी, स्क्रीनशॉट और समय निजी तौर पर रखें। अपने खातों में अनजान लेन-देन पर नज़र रखें।',
      ),
    );
    return steps;
  }

  if (input.downloaded) {
    steps.push(
      bi(
        'Do not open the downloaded file or approve an installation. Note the filename and sender, then remove the file from Downloads.',
        'डाउनलोड की गई फ़ाइल न खोलें और इंस्टॉल की अनुमति न दें। फ़ाइल का नाम और भेजने वाले की जानकारी लिखकर फ़ाइल को Downloads से हटा दें।',
      ),
    );
    steps.push(
      bi(
        'On Android, keep Install unknown apps disabled and run Google Play Protect or a trusted mobile security scan.',
        'Android पर Install unknown apps बंद रखें और Google Play Protect या भरोसेमंद मोबाइल सुरक्षा जाँच चलाएँ।',
      ),
    );
  }
  if (input.clicked)
    steps.push(
      bi(
        'Close the page. Do not enter credentials, approve a notification, install a file or make a payment.',
        'पेज बंद करें। कोई जानकारी न भरें, सूचना की अनुमति न दें, फ़ाइल इंस्टॉल न करें और भुगतान न करें।',
      ),
    );
  if (!input.clicked && !input.downloaded)
    steps.push(
      bi(
        'Do not reply, call the supplied number, scan the QR code, install an attachment or follow a payment link.',
        'जवाब न दें, दिए गए नंबर पर कॉल न करें, QR कोड स्कैन न करें, फ़ाइल इंस्टॉल न करें और भुगतान लिंक न खोलें।',
      ),
    );
  steps.push(
    bi(
      'Open the official eChallan service independently and check for a matching record. A real challan cannot authenticate this message.',
      'आधिकारिक ई-चालान सेवा अलग से खोलकर रिकॉर्ड मिलाएँ। वहाँ चालान मिलने से इस संदेश की सच्चाई की पुष्टि नहीं होती।',
    ),
  );
  steps.push(
    telecomAttempt(input.channel)
      ? bi(
          'Keep the original message or call details. If suspicious, report the communication to Chakshu. For a suspect number or link, choose Suspect Data → Report Suspect to I4C on the national portal.',
          'मूल संदेश या कॉल का विवरण रखें। शक हो तो चक्षु पर इसकी सूचना दें। संदिग्ध नंबर या लिंक के लिए राष्ट्रीय पोर्टल पर Suspect Data → Report Suspect to I4C चुनें।',
        )
      : bi(
          'Preserve the original details privately. If suspicious, use Suspect Data → Report Suspect to I4C on the national portal to report the email address, number or link.',
          'मूल विवरण निजी तौर पर रखें। शक हो तो राष्ट्रीय पोर्टल पर Suspect Data → Report Suspect to I4C चुनकर ईमेल पते, नंबर या लिंक की सूचना दें।',
        ),
  );
  return steps;
}
