import { t, type Language } from './i18n.ts';
import type { Outcome } from './cases';
import type { Stage } from './workflow';

export function guideText(stage: Stage, language: Language, outcome?: Outcome) {
  const guides: Record<Stage, string> = {
    home: t(
      language,
      'Compare a challan, check a message or find out how to follow up on an earlier payment.',
      'चालान मिलाएँ, संदेश जाँचें या पुराने भुगतान की जानकारी पाने का तरीका देखें।',
    ),
    payment: t(
      language,
      'Choose where you paid and what happened. Check the receipt with that service before paying again.',
      'कहाँ भुगतान किया और क्या हुआ, यह चुनें। फिर से भुगतान करने से पहले उसी सेवा पर रसीद जाँचें।',
    ),
    upload: t(
      language,
      'Choose the records to compare. Enter details yourself. Where available, AI reading needs separate permission before any files are sent.',
      'तुलना के लिए रिकॉर्ड चुनें। विवरण ख़ुद भरें। जहाँ AI सुविधा है, वहाँ फ़ाइलें भेजने से पहले अलग अनुमति ज़रूरी है।',
    ),
    processing: t(
      language,
      'Your records are being prepared. Check each value against the original before confirming it.',
      'रिकॉर्ड तैयार हो रहे हैं। पुष्टि करने से पहले हर मान को मूल रिकॉर्ड से मिलाएँ।',
    ),
    review: t(
      language,
      'Check each entry against the original. If you cannot read it, confirm that it is unclear. Editing an entry removes its confirmation.',
      'हर जानकारी को मूल रिकॉर्ड से मिलाएँ। पढ़ न सकें तो उसके अस्पष्ट होने की पुष्टि करें। जानकारी बदलते ही उसकी पुष्टि हट जाती है।',
    ),
    result:
      outcome === 'supported'
        ? t(
            language,
            'Read what the records show and what still needs checking before preparing a summary. Confirm any date with the issuing authority.',
            'सार बनाने से पहले पढ़ें कि रिकॉर्ड में क्या दिखता है और क्या जाँचना बाकी है। तारीख़ की पुष्टि जारी करने वाले विभाग से करें।',
          )
        : t(
            language,
            'A packet is unavailable for this result. Read the reason and check the original records. You can still contact the issuer.',
            'इस नतीजे पर पैकेट नहीं बन सकता। कारण पढ़ें और मूल रिकॉर्ड जाँचें। फिर भी आप चालान जारी करने वाले विभाग से संपर्क कर सकते हैं।',
          ),
    packet: t(
      language,
      'Choose masked IDs or full details. Check the preview and approve this version to download the PDF or manifest, or copy a brief. Full details are private.',
      'छिपे नंबर या पूरा विवरण चुनें। सार जाँचकर इस कॉपी को मंज़ूरी दें। फिर PDF या मैनिफ़ेस्ट डाउनलोड करें या सार कॉपी करें। पूरा विवरण निजी है।',
    ),
    scam: t(
      language,
      'Keep the link closed. Paste only the message text and mark what happened. If money was lost, use a clean device to call 1930 immediately.',
      'लिंक न खोलें। केवल संदेश का पाठ चिपकाएँ और जो हुआ वह चुनें। आर्थिक नुक़सान होने पर सुरक्षित फ़ोन से तुरंत 1930 पर कॉल करें।',
    ),
  };
  return guides[stage];
}
