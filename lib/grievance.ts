import { pick, t } from './i18n.ts';
import type { Packet } from './packet.ts';

const MAX_LENGTH = 500;

/** Use the already reviewed, mode-specific packet. Never read the raw case here. */
export function grievanceFor(packet: Packet): string {
  const { language, claims, duplicate } = packet;
  if (!claims.length) throw new Error('A supported finding is required.');
  const warning = packet.synthetic
    ? t(language, 'Fictional example. Do not submit.', 'काल्पनिक उदाहरण। जमा न करें।')
    : '';
  const request = duplicate
    ? t(
        language,
        'Please review both notices and confirm whether they concern different offences.',
        'कृपया दोनों चालान जाँचें और बताएँ कि क्या ये अलग-अलग उल्लंघनों के लिए हैं।',
      )
    : t(
        language,
        'Please check the original photograph and vehicle record and advise whether a correction is needed.',
        'कृपया मूल फ़ोटो और वाहन रिकॉर्ड जाँचें और बताएँ कि क्या सुधार की ज़रूरत है।',
      );
  const observations = claims.map((claim) => pick(language, claim.statement)).join(' ');
  const compose = (...parts: string[]) => parts.filter(Boolean).join(' ');
  let body = observations;
  const draft = (content: string) => compose(warning, content, request);
  if (draft(body).length > MAX_LENGTH) body = claims.map((claim) => claim.title).join(' · ');
  if (packet.packetMode !== 'official') return draft(body);

  // Keep identifiers whole. When a source is unusually long, omit a complete
  // optional sentence rather than cutting through a number or a Hindi word.
  if (packet.hasNumber) {
    const label = duplicate ? t(language, 'Challans', 'दोनों चालान') : t(language, 'Challan', 'चालान');
    const withNumbers = compose(label, packet.number + t(language, '.', '।'), body);
    if (draft(withNumbers).length <= MAX_LENGTH) body = withNumbers;
  }
  if (duplicate) {
    // Cite the first record after the comparison establishes matching details.
    for (const key of ['captureA', 'eventA']) {
      const fact = packet.sourceFacts.find((item) => item.key === key);
      if (!fact) continue;
      const withDetail = compose(body, fact.label, '·', fact.value + t(language, '.', '।'));
      if (draft(withDetail).length <= MAX_LENGTH) body = withDetail;
    }
  }
  return draft(body);
}
