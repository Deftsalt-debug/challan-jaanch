import { bi, type Bilingual } from './i18n.ts';
import {
  eventDifference,
  isValidIsoDate,
  normaliseIdentifier,
  noticeKey,
  parseEvent,
} from './evidence-input.ts';
import { duplicateKeys, type CaseFact, type Assessment } from './case-types.ts';

export function compareNotices(facts: Record<string, CaseFact>, issueDate: string): Assessment {
  function noRepeatedCapture(reason: 'same-number' | 'different-ids'): Assessment {
    const sameNumber = reason === 'same-number';
    return {
      outcome: 'none',
      eyebrow: bi('Repeated capture not established', 'एक ही कैप्चर की पुष्टि नहीं हुई'),
      headline: sameNumber
        ? bi('Both entries have the same notice number.', 'दोनों जगह एक ही चालान नंबर है।')
        : bi('The capture IDs differ.', 'दोनों कैप्चर आईडी अलग हैं।'),
      explanation: sameNumber
        ? bi(
            'The numbers match after formatting is removed. These entries cannot establish that two notices were issued.',
            'लिखावट का अंतर हटाने पर नंबर मेल खाते हैं। इससे दो अलग चालान जारी होने की पुष्टि नहीं होती।',
          )
        : bi(
            'The two image IDs you entered do not match. We cannot tell from these entries whether the same capture was used twice.',
            'आपने जो फ़ोटो आईडी भरी हैं, वे मेल नहीं खातीं। इससे एक ही फ़ोटो दोबारा इस्तेमाल होने की पुष्टि नहीं होती।',
          ),
      findings: [],
      counterChecks: [
        {
          label: sameNumber ? bi('Notice numbers', 'चालान नंबर') : bi('Capture IDs', 'कैप्चर आईडी'),
          result: 'resolved',
          explanation: sameNumber
            ? bi(
                'Spaces, punctuation and letter case are ignored when comparing notice numbers.',
                'चालान नंबर मिलाते समय खाली जगह, विराम चिह्न और छोटे-बड़े अक्षरों का अंतर छोड़ दिया जाता है।',
              )
            : bi(
                'This check looks for the same image ID on both records.',
                'इस जाँच में दोनों रिकॉर्ड की फ़ोटो आईडी मिलाई जाती हैं।',
              ),
        },
      ],
      nextBestEvidence: sameNumber
        ? bi(
            'Check that you have two separate notices. Compare the number printed at the top of each one.',
            'जाँचें कि आपके पास दो अलग चालान हैं। हर चालान के ऊपर छपा नंबर मिलाएँ।',
          )
        : bi(
            'Check the ID printed with each photo. A camera code alone cannot identify a specific capture.',
            'हर फ़ोटो के साथ छपी आईडी जाँचें। सिर्फ़ कैमरा कोड से किसी एक फ़ोटो की पहचान नहीं हो सकती।',
          ),
    };
  }

  function withheld(reason: Bilingual): Assessment {
    return {
      outcome: 'unable',
      eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
      headline: bi('The two records cannot be matched reliably.', 'दोनों रिकॉर्ड का भरोसेमंद मिलान नहीं हो सकता।'),
      explanation: reason,
      findings: [],
      counterChecks: [
        {
          label: bi('Capture details', 'घटना का विवरण'),
          result: 'unresolved',
          explanation: reason,
        },
      ],
      nextBestEvidence: bi(
        'Compare both original notices and their capture details. Ask the issuer for anything missing.',
        'दोनों मूल चालान और घटना का विवरण मिलाएँ। जो जानकारी नहीं मिली है, वह जारी करने वाले विभाग से माँगें।',
      ),
    };
  }

  if (duplicateKeys.some((key) => facts[key].clarity !== 'clear' || facts[key].alternatives?.length)) {
    return withheld(
      bi(
        'At least one required ID or capture detail is missing, unclear or has another plausible reading.',
        'कोई ज़रूरी आईडी या घटना का विवरण नहीं मिला, साफ़ नहीं है या उसे एक से अधिक तरह से पढ़ा जा सकता है।',
      ),
    );
  }
  const numberA = noticeKey(facts.challanA.value);
  const numberB = noticeKey(facts.challanB.value);
  if (numberA === numberB) return noRepeatedCapture('same-number');

  const captureA = normaliseIdentifier(facts.captureA.value);
  const captureB = normaliseIdentifier(facts.captureB.value);
  if (captureA !== captureB) return noRepeatedCapture('different-ids');
  const first = parseEvent(facts.eventA.value);
  const second = parseEvent(facts.eventB.value);
  if ([numberA, numberB, noticeKey(first.camera), noticeKey(second.camera)].includes(noticeKey(captureA))) {
    return withheld(
      bi(
        'The capture ID repeats a notice number or camera code. Check the separate image ID on each notice.',
        'कैप्चर आईडी में चालान नंबर या कैमरा कोड दोहराया गया है। हर चालान पर फ़ोटो की अलग आईडी जाँचें।',
      ),
    );
  }
  const difference = eventDifference(first, second);
  if (difference) return withheld(difference);
  if (isValidIsoDate(issueDate) && first.date.trim() > issueDate) {
    return withheld(
      bi(
        'The capture date is after the first notice was issued. Check both dates.',
        'घटना की तारीख़ पहला चालान जारी होने के बाद की है। दोनों तारीख़ें जाँचें।',
      ),
    );
  }
  return {
    outcome: 'supported',
    eyebrow: bi('Matching capture details', 'घटना का विवरण मेल खाता है'),
    headline: bi(
      'Two notice numbers share the same capture details.',
      'दो अलग चालानों में घटना का विवरण एक जैसा है।',
    ),
    explanation: bi(
      'The printed details match. Only the issuer can confirm whether the notices cover separate offences.',
      'छपे हुए विवरण मेल खाते हैं। सिर्फ़ जारी करने वाला विभाग बता सकता है कि चालान अलग-अलग उल्लंघनों के लिए हैं या नहीं।',
    ),
    findings: [
      {
        id: 'F-DUP-01',
        title: bi('Repeated capture details', 'घटना का एक जैसा विवरण'),
        neutralClaim: bi(
          'Two distinct notice numbers share the same capture ID, date, time, camera or location code and amount.',
          'दो अलग चालान नंबरों पर कैप्चर आईडी, घटना की तारीख़ और समय, कैमरा या स्थान कोड और राशि एक जैसे हैं।',
        ),
        rule: 'EXACT_DUPLICATE_EVENT',
        anchors: [...duplicateKeys],
        limitations: [
          bi(
            'The comparison does not establish that the same offence was charged twice.',
            'इस मिलान से यह साबित नहीं होता कि एक ही उल्लंघन के लिए दो बार चालान हुआ है।',
          ),
        ],
        packetEligible: true,
      },
    ],
    counterChecks: [
      {
        label: bi('Distinct notice numbers', 'अलग-अलग चालान नंबर'),
        result: 'resolved',
        explanation: bi(
          'The numbers still differ after formatting is removed.',
          'लिखावट का अंतर हटाने पर भी दोनों चालान नंबर अलग हैं।',
        ),
      },
      {
        label: bi('Matching capture details', 'घटना का मिलान'),
        result: 'resolved',
        explanation: bi(
          'The capture ID, date, time, camera or location code and amount match.',
          'कैप्चर आईडी, तारीख़, समय, कैमरा या स्थान कोड और राशि मेल खाते हैं।',
        ),
      },
      {
        label: bi('Possible separate offences', 'अलग-अलग उल्लंघनों की संभावना'),
        result: 'unresolved',
        explanation: bi(
          'Ask the issuer whether the two notices cover different offences.',
          'जारी करने वाले विभाग से पूछें कि क्या दोनों चालान अलग-अलग उल्लंघनों के लिए हैं।',
        ),
      },
    ],
  };
}
