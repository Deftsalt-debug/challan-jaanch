import { t, type Language } from './i18n';
import type { Outcome } from './cases';
import type { Stage } from './workflow';

export function guideText(stage: Stage, language: Language, outcome?: Outcome) {
  return (
    {
      upload: t(
        language,
        'Choose the records to compare. Enter the fields locally, or consent separately to sending selected files for AI reading.',
        'तुलना के लिए रिकॉर्ड चुनें। फ़ील्ड ख़ुद भरें या AI के लिए फ़ाइलें भेजने की अलग सहमति दें।',
      ),
      processing: t(
        language,
        'The application maps observable facts to their sources. Artificial intelligence may extract a field, but it cannot decide the case. You will verify every decisive value next.',
        'ऐप दिखने वाले तथ्यों को उनके स्रोत से जोड़ता है। कृत्रिम बुद्धिमत्ता कोई फ़ील्ड निकाल सकती है, पर केस तय नहीं कर सकती। आगे आप हर निर्णायक मान जाँचेंगे।',
      ),
      review: t(
        language,
        'Use the sources view to inspect each record, the character diff to compare every plate position, and the rule clock to see the calculated safety date. Confirm every decisive value before comparing.',
        'हर रिकॉर्ड देखने के लिए स्रोत दृश्य, नंबर का हर अक्षर मिलाने के लिए अक्षर तुलना, और गणना की गई सुरक्षित तारीख़ देखने के लिए नियम घड़ी इस्तेमाल करें। तुलना से पहले हर निर्णायक मान पुष्ट करें।',
      ),
      result:
        outcome === 'supported'
          ? t(
              language,
              'The confirmed records support a narrow objective contradiction. Read the findings, the counter-checks and the clock before preparing a citizen packet.',
              'पुष्ट रिकॉर्ड एक सीमित वस्तुनिष्ठ विरोधाभास दिखाते हैं। नागरिक पैकेट बनाने से पहले निष्कर्ष, विपरीत जाँचें और समय-सीमा पढ़ें।',
            )
          : t(
              language,
              'The evidence does not safely support an objective claim. Review the open counter-checks and improve the source material before proceeding.',
              'सबूत किसी वस्तुनिष्ठ दावे को सुरक्षित रूप से नहीं टिकाते। आगे बढ़ने से पहले खुली विपरीत जाँचें देखें और स्रोत सामग्री बेहतर करें।',
            ),
      packet: t(
        language,
        'Choose a redacted share or official handoff view, inspect the claim-to-source map, complete the human attestation, then download the PDF or JSON or copy a share-safe brief.',
        'छिपाकर साझा या आधिकारिक सौंपना चुनें, दावे से स्रोत तक का नक़्शा देखें, मानव पुष्टि पूरी करें, फिर PDF या JSON डाउनलोड करें या सुरक्षित सार कॉपी करें।',
      ),
      scam: t(
        language,
        'Paste a suspicious challan message as plain text. The local checker never opens its links. Mark exactly what happened; if money was sent, an app was installed, or dangerous permissions were granted, use a clean device and call 1930 immediately.',
        'संदिग्ध चालान संदेश सादे पाठ में चिपकाएँ। स्थानीय जाँचकर्ता उसके लिंक कभी नहीं खोलता। जो हुआ उसे ठीक-ठीक चुनें; अगर पैसा भेजा गया, ऐप इंस्टॉल हुआ या ख़तरनाक अनुमति दी गई, तो सुरक्षित फ़ोन से तुरंत 1930 पर कॉल करें।',
      ),
      home: t(
        language,
        'Choose to compare a challan, inspect a message or check how to follow up on an earlier payment.',
        'चालान जाँच ग़लत या संभावित रूप से फ़र्ज़ी इलेक्ट्रॉनिक चालानों के लिए एक साक्ष्य जाँच है।',
      ),
    } as Record<Stage, string>
  )[stage];
}
