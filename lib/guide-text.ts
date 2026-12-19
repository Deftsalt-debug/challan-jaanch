import { t, type Language } from './i18n';
import type { Outcome } from './cases';
import type { Stage } from './workflow';

export function guideText(stage: Stage, language: Language, outcome?: Outcome) {
  const guides: Record<Stage, string> = {
    home: t(
      language,
      'Compare a challan, check a message or find out how to follow up on an earlier payment.',
      'चालान मिलाएँ, संदेश जाँचें या पुराने भुगतान की जानकारी पाने का तरीका देखें।',
    ),
    upload: t(
      language,
      'Choose the records to compare. Enter the fields yourself or give separate permission to send the selected files for AI reading.',
      'तुलना के लिए रिकॉर्ड चुनें। विवरण ख़ुद भरें या AI के लिए चुनी गई फ़ाइलें भेजने की अलग अनुमति दें।',
    ),
    processing: t(
      language,
      'Your records are being prepared. Check each value against the original before confirming it.',
      'रिकॉर्ड तैयार हो रहे हैं। पुष्टि करने से पहले हर मान को मूल रिकॉर्ड से मिलाएँ।',
    ),
    review: t(
      language,
      'Open the source panel to check your records. Confirm each required value, even if you mark the original unclear. Editing a value removes its confirmation.',
      'स्रोत खोलकर रिकॉर्ड जाँचें। मूल अस्पष्ट हो तब भी हर ज़रूरी मान की पुष्टि करें। मान बदलते ही उसकी पुष्टि हट जाती है।',
    ),
    result:
      outcome === 'supported'
        ? t(
            language,
            'Your records show a difference. Read the findings and limits before preparing a summary. Confirm any date with the issuing authority.',
            'रिकॉर्ड में अंतर है। सार बनाने से पहले नतीजे और सीमाएँ पढ़ें। तारीख़ की पुष्टि जारी करने वाले विभाग से करें।',
          )
        : t(
            language,
            'These records do not support a report. Check the originals and review the reasons shown.',
            'इन रिकॉर्ड से रिपोर्ट नहीं बन सकती। मूल रिकॉर्ड और दिखाए गए कारण जाँचें।',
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
