import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHAKSHU_URL,
  CYBERCRIME_REPORT_URL,
  CYBERCRIME_SUSPECT_URL,
  OFFICIAL_ECHALLAN_URL,
  inspectChallanMessage,
  officialSafetyUrls,
  responseSteps,
  safetyLinks,
} from '../lib/scam-shield.ts';
import { nextRoutes } from '../lib/routes.ts';

const clear = {
  channel: 'sms',
  message: '',
  paid: false,
  clicked: false,
  downloaded: false,
  installed: false,
  grantedPermissions: false,
  sharedCredentials: false,
};
const assess = (message, overrides = {}) => inspectChallanMessage({ ...clear, message, ...overrides });
const has = (message, id) => assess(message).signals.some((signal) => signal.id === id);

test('new grievances and existing national E-Tickets have separate destinations', () => {
  for (const outcome of ['supported', 'none', 'unable', 'review']) {
    const plan = nextRoutes(outcome, null);
    const route = plan.routes.find((item) => item.id === 'grievance');
    assert.equal(route.url, 'https://echallan.parivahan.gov.in/gsticket/');
    assert.equal(route.secondary.url, 'https://echallan.parivahan.gov.in/gsticket/search');
    assert.match(route.secondary.label.en, /national.*E-Ticket/);
    assert.match(route.secondary.label.hi, /राष्ट्रीय.*ई-टिकट/);
    assert.doesNotMatch(route.when.en, /your evidence packet/);
    assert.doesNotMatch(plan.lead.en, /you have a packet/i);
    assert.match(plan.caution.en, /acknowledgement/);
  }
});

test('a host match never authenticates a sender, even beside Hindi punctuation', () => {
  for (const origin of [
    'echallan.parivahan.gov.in',
    'echallan.parivahan.nic.in',
    'mparivahan.parivahan.gov.in',
  ]) {
    const exact = assess('पता https://' + origin + '।');
    assert.equal(exact.destinations[0].hostname, origin);
    assert.equal(exact.destinations[0].classification, 'official');
    assert.equal(exact.outcome, 'unverified');
    assert.match(exact.explanation.en, /cannot authenticate/);
    assert.match(exact.explanation.hi, /पहचान नहीं कर/);
    for (const value of [origin, origin + '।', 'http://' + origin, 'https://' + origin + ':8443']) {
      const result = assess(value);
      assert.equal(result.destinations[0].classification, 'unverified', value);
      assert.equal(result.outcome, 'suspicious', value);
    }
    assert.equal(assess('https://' + origin + '.example/pay।').outcome, 'danger');
  }
  for (const origin of ['mahatrafficechallan.gov.in', 'echallan.tspolice.gov.in']) {
    assert.equal(assess(origin).destinations[0].classification, 'unverified');
    assert.equal(assess('https://' + origin).destinations[0].classification, 'government');
  }
});

test('misleading address credentials and ordinary punctuation keep paths and identifiers private', () => {
  const confusing = assess('https://echallan.parivahan.gov.in@sample.example/secret?ref=private।');
  assert.equal(confusing.outcome, 'danger');
  assert.equal(confusing.destinations[0].display, 'sample.example');
  assert.ok(confusing.signals.some((signal) => signal.id.startsWith('userinfo-')));
  assert.doesNotMatch(JSON.stringify(confusing.signals), /secret|private/);
  assert.equal(assess('https://echallan.example।').destinations[0].hostname, 'echallan.example');
  assert.equal(assess('https://echallan.example॥').destinations[0].hostname, 'echallan.example');
  assert.equal(assess('https://echallan.parivahan.gov.in।कृपया').destinations[0].classification, 'official');
  assert.equal(assess('https://supportoffice.example/').destinations[0].classification, 'unverified');
  assert.equal(assess('दस्तावेज़ challan.pdf').destinations.length, 0);
  assert.equal(assess('RTO-Challan.apk').destinations.length, 0);
  assert.ok(has('RTO-Challan.apk', 'apk'));
  assert.equal(assess('https://challan.pdf').destinations.length, 1);
});

test('safety reminders alone do not allege a credential request', () => {
  for (const message of [
    'Never share your OTP.',
    'We never ask for your PIN.',
    'Do not share OTP/PIN with anyone.',
    'Don’t share your password.',
    'ओटीपी किसी को न बताएं।',
    'अपना पिन किसी को मत बताओ।',
    'OTP कभी किसी को ना बताएं।',
    'OTP या PIN किसी से शेयर न करें।',
    'पिन साझा नहीं करें।',
    'OTP share mat karo.',
    'OTP kisi ko nahi batana.',
    'OTP share na karein',
    'We will never ask you to share your OTP or PIN.',
    'Do not tell anyone your OTP even if they ask.',
    'Never share or disclose your OTP.',
    'हम कभी आपका OTP नहीं पूछते।',
  ]) {
    const result = assess(message);
    assert.equal(result.outcome, 'unverified', message);
    assert.equal(result.track, 'verify', message);
  }
  assert.equal(assess('Your OTP is [removed]').outcome, 'suspicious');
  assert.equal(has('Your OTP is [removed]', 'credentials'), false);
});

test('a warning does not cancel real requests in English, Hindi or Hinglish', () => {
  for (const message of [
    'Share your password',
    'Send your PIN',
    'PIN batao',
    'Tell me your OTP',
    'आपका पिन बताओ',
    'अपना पिन भेजें।',
    'ओटीपी बताइए।',
    'पासवर्ड दर्ज करें',
    'OTP bhejo',
    'PIN दो',
    'कृपया PIN दें',
    'Never share OTP but send us your PIN.',
    'Do not share OTP. Enter your PIN here.',
    'किसी से OTP शेयर न करें। अब पिन बताओ।',
    'OTP मत बताओ लेकिन मुझे PIN भेजो।',
  ]) {
    assert.ok(has(message, 'credentials'), message);
    assert.equal(assess(message).outcome, 'danger', message);
  }
  assert.equal(assess('Never share your OTP.', { sharedCredentials: true }).track, 'emergency');
});

test('payment, app and urgency checks handle both scripts without treating a receipt as an APK', () => {
  for (const value of ['Install APK', 'APK install karo', 'Install Update', 'ऐप डाउनलोड करें', 'इंस्टाल करें']) {
    assert.ok(has(value, 'apk'), value);
  }
  for (const value of [
    'Download your receipt.',
    'चालान की रसीद डाउनलोड करें।',
    'Do not install an APK.',
    'ऐप डाउनलोड मत करें।',
  ]) {
    assert.equal(has(value, 'apk'), false);
  }
  assert.ok(has('Download the receipt from the link below.', 'receipt-link'));
  assert.ok(has('लिंक पर जाकर चालान की रसीद देखें।', 'receipt-link'));
  for (const value of [
    '₹५००',
    '५०० रुपये',
    'चालान के लिए QR स्कैन करें।',
    'Challan ka paisa abhi bhejo',
    'upi://pay?pa=fake%40ybl',
  ]) {
    assert.ok(has(value, 'direct-payment'), value);
  }
  for (const value of ['Licence will be suspended', 'within 15 mins', '१० मिनट में भरें', 'जल्दी करें', 'jaldi']) {
    assert.ok(has(value, 'threat'), value);
  }
  assert.ok(has('demo@ybl.', 'upi-handle'));
  assert.ok(has('demo@ybl।', 'upi-handle'));
  assert.equal(has('demo@ybl.example', 'upi-handle'), false);
});

test('QR, UPI and rupee wording warrants a check without assuming a payment or fraud', () => {
  for (const message of [
    'Scan the QR code to pay.',
    'Challan cancel ke liye QR code scan karo',
    'चालान रद्द करने के लिए QR कोड स्कैन करें।',
    'क्यू आर कोड स्कैन करें।',
    'Pay Rs 500 by UPI',
    'Pay via UPI',
    'UPI se pay karo',
    'यूपीआई से भुगतान करें।',
    'Fine Rs. 500',
    '500 INR due',
    'चालान रु. ५००',
    'चालान की राशि ५०० रु।',
  ]) {
    const result = assess(message);
    assert.equal(result.outcome, 'suspicious', message);
    assert.equal(result.track, 'report-attempt', message);
    assert.deepEqual(
      result.signals.map((signal) => signal.id),
      ['direct-payment'],
      message,
    );
  }
  for (const message of ['Never share your UPI PIN.', 'UPI PIN किसी को न बताएं।', 'Your receipt is ready.']) {
    assert.equal(assess(message).outcome, 'unverified', message);
  }
});

test('warnings against screen sharing, installations and sharing codes do not become requests', () => {
  for (const message of [
    'Never share your screen with anyone.',
    'We never ask you to share your screen.',
    'Never share your screen or install AnyDesk.',
    'Do not grant anyone remote access.',
    'Never install APK files from unknown sources.',
    'Do not install any app or APK sent by SMS.',
    'Do not install an APK or share your OTP.',
    'Never share your OTP or install any APK.',
    'Do not download APKs. Never provide remote access.',
    'Never install mParivahan from a text.',
    'अनजान लिंक न खोलें। कभी भी स्क्रीन शेयर न करें।',
    'किसी को भी रिमोट एक्सेस न दें।',
    'किसी भी अनजान स्रोत से APK डाउनलोड न करें।',
    'कभी भी अपनी स्क्रीन शेयर या OTP साझा न करें।',
    'OTP किसी के साथ साझा करने से बचें।',
    'OTP mat share karo.',
    'Screen share mat karo.',
  ]) {
    assert.equal(assess(message).outcome, 'unverified', message);
  }
});

test('requests remain visible after a warning and only selected actions can declare exposure', () => {
  for (const [message, id] of [
    ['Never share your screen but install AnyDesk.', 'remote-access'],
    ['Never install APK files. Share your screen now.', 'remote-access'],
    ['किसी को स्क्रीन शेयर न करें लेकिन हमें रिमोट एक्सेस दें।', 'remote-access'],
    ['Never share your PIN. Install the traffic challan app.', 'apk'],
    ['किसी को भी रिमोट एक्सेस न दें। अब ऐप डाउनलोड करें।', 'apk'],
    ['Never share your screen. Please read out your OTP.', 'credentials'],
    ['ओ.टी.पी. बताएं।', 'credentials'],
    ['आपका OTP क्या है?', 'credentials'],
    ['OTP boliye', 'credentials'],
    ['OTP bataye', 'credentials'],
    ['What is your OTP?', 'credentials'],
    ['I gave him my card number and CVV.', 'credentials'],
    ['I shared my screen during a call.', 'remote-access'],
    ['मैंने अपनी स्क्रीन साझा की।', 'remote-access'],
  ]) {
    assert.ok(has(message, id), message);
    assert.equal(assess(message).outcome, 'danger', message);
    assert.equal(assess(message).track, 'report-attempt', message);
  }
  const device = { ...clear, grantedPermissions: true };
  assert.equal(inspectChallanMessage(device).track, 'emergency');
  assert.match(responseSteps(device)[0].en, /Disconnect.*screen sharing.*remote access/);
  assert.match(responseSteps(device)[0].hi, /बंद करें.*स्क्रीन शेयरिंग.*रिमोट एक्सेस/);
  assert.equal(assess('Never share your screen.', { sharedCredentials: true }).track, 'emergency');
});

test('the channel selects attempt-report links and keeps evidence out of every destination', () => {
  for (const channel of ['email', 'other', 'call', 'whatsapp', 'sms']) {
    const input = {
      ...clear,
      message: 'https://challan.example/private?secret=sample',
      channel,
      clicked: true,
    };
    const links = safetyLinks(input);
    assert.equal(links[0].url, OFFICIAL_ECHALLAN_URL);
    assert.ok(links.some((item) => item.url === CYBERCRIME_SUSPECT_URL));
    const telecom = ['call', 'whatsapp', 'sms'].includes(channel);
    assert.equal(
      links.some((item) => item.url === CHAKSHU_URL),
      telecom,
    );
    assert.equal(
      links.some((item) => item.url === CYBERCRIME_REPORT_URL),
      false,
    );
    const steps = responseSteps(input);
    assert.equal(
      steps.some((item) => item.en.includes('Chakshu')),
      telecom,
    );
    assert.equal(
      steps.some((item) => item.hi.includes('चक्षु')),
      telecom,
    );
    assert.ok(steps.some((item) => item.en.includes('Report Suspect to I4C')));
    for (const link of links) {
      assert.ok(officialSafetyUrls.includes(link.url));
      assert.match(link.label.hi, /[\u0900-\u097F]/u);
      assert.match(link.purpose.hi, /[\u0900-\u097F]/u);
    }
    assert.doesNotMatch(JSON.stringify([links, steps]), /challan\.example|private\?|secret=sample/);
  }
});

test('all 64 exposure combinations keep independent events, immediate actions and relevant records', () => {
  const keys = ['clicked', 'downloaded', 'installed', 'grantedPermissions', 'sharedCredentials', 'paid'];
  const ids = ['clicked', 'downloaded', 'installed', 'permissions', 'shared', 'paid'];
  for (let mask = 0; mask < 64; mask++) {
    const input = { ...clear, ...Object.fromEntries(keys.map((key, i) => [key, Boolean(mask & (1 << i))])) };
    const plan = inspectChallanMessage(input);
    const steps = responseSteps(input);
    const links = safetyLinks(input);
    const compromised = input.installed || input.grantedPermissions;
    const emergency = compromised || input.sharedCredentials || input.paid;
    assert.deepEqual(
      plan.signals.map((s) => s.id).sort(),
      ids.filter((_, i) => input[keys[i]]).sort(),
      String(mask),
    );
    assert.equal(plan.track === 'emergency', emergency);
    assert.ok(steps.every((step) => step.en.trim() && /[\u0900-\u097F]/u.test(step.hi)));
    if (!emergency) continue;
    assert.equal(links[0].url, CYBERCRIME_REPORT_URL);
    assert.ok(!links.some((item) => item.url === CHAKSHU_URL || item.url === CYBERCRIME_SUSPECT_URL));
    if (compromised) assert.match(steps[0].en, /Disconnect/);
    const call = steps[compromised ? 1 : 0];
    assert.match(call.en, /1930.*bank/);
    assert.match(call.hi, /1930.*बैंक/);
    if (input.paid) {
      assert.ok(
        steps.some((step) => /transaction ID.*amount.*time/.test(step.en) && /आईडी.*राशि.*समय/.test(step.hi)),
      );
    }
    const report = steps.findIndex((step) => step.en.includes('cybercrime.gov.in'));
    assert.ok(report > 0);
    if (compromised && (input.paid || input.sharedCredentials)) {
      assert.ok(report < steps.findIndex((step) => step.en.includes('Play Protect')));
    }
  }
});
