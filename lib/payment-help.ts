import { bi, pick, type Bilingual, type Language } from './i18n.ts';
import { VIRTUAL_COURT_URL } from './routes.ts';

export type PaymentPortal = 'nextgen' | 'national' | 'court' | 'gpay' | 'other';
export type PaymentIssue = 'debited' | 'receipt' | 'pending' | 'twice';
export const paymentPortals: { id: PaymentPortal; label: Bilingual }[] = [
  { id: 'nextgen', label: bi('NextGen eChallan', 'NextGen ई-चालान') },
  { id: 'national', label: bi('National eChallan', 'राष्ट्रीय ई-चालान') },
  { id: 'court', label: bi('Virtual Court', 'वर्चुअल कोर्ट') },
  { id: 'gpay', label: bi('Google Pay bill payment', 'Google Pay बिल भुगतान') },
  { id: 'other', label: bi('Other portal or unsure', 'अन्य पोर्टल या पता नहीं') },
];
export const paymentIssues: { id: PaymentIssue; label: Bilingual }[] = [
  { id: 'debited', label: bi('Money deducted, no receipt', 'पैसा कटा, रसीद नहीं मिली') },
  { id: 'receipt', label: bi('I need my receipt', 'मुझे रसीद की प्रति चाहिए') },
  { id: 'pending', label: bi('Pending despite receipt', 'रसीद है, फिर भी लंबित') },
  { id: 'twice', label: bi('I may have paid twice', 'शायद दो बार भुगतान हो गया') },
];

export const paymentFraudWarning = bi(
  'Paid through a suspicious message or see an unauthorised debit? Use a trusted device to call 1930 and notify your bank immediately. Do not wait for a refund.',
  'संदिग्ध संदेश के ज़रिए पैसे भेजे या बिना अनुमति पैसे कटे? भरोसेमंद फ़ोन से तुरंत 1930 पर कॉल करें और बैंक को सूचना दें। रिफ़ंड का इंतज़ार न करें।',
);

const nextgenServices = 'https://echallan.parivahan.nic.in/challan';
const nextgenPending = 'https://echallan.parivahan.nic.in/challan/payment-verification';
const nationalServices = 'https://echallan.parivahan.gov.in/index/challan-services';
const nationalPending = 'https://echallan.parivahan.gov.in/payment-verification';
const googleHelp = {
  en: 'https://support.google.com/pay/india/answer/16376992?hl=en-IN',
  hi: 'https://support.google.com/pay/india/answer/16376992?hl=hi',
} as const;

export function paymentSourcesFor(language: Language) {
  return [
    { url: nextgenServices, label: bi('NextGen services', 'NextGen सेवाएँ') },
    { url: nextgenPending, label: bi('NextGen transactions', 'NextGen लेन-देन') },
    {
      url: 'https://vcourts.gov.in/virtualcourt/faq.php',
      label: bi('Virtual Courts FAQ', 'वर्चुअल कोर्ट के प्रश्नोत्तर'),
    },
    { url: googleHelp[language], label: bi('Google Pay help', 'Google Pay सहायता') },
    { url: nationalServices, label: bi('National services', 'राष्ट्रीय सेवाएँ') },
    { url: nationalPending, label: bi('National transactions', 'राष्ट्रीय पोर्टल पर लेन-देन') },
  ] as const;
}
export const paymentSources = paymentSourcesFor('en');

export interface PaymentPlan {
  title: Bilingual;
  steps: Bilingual[];
  records: Bilingual[];
  destination: { url: string; label: Bilingual };
}

function paymentDestination(portal: PaymentPortal, issue: PaymentIssue, language: Language) {
  if (portal === 'gpay')
    return {
      url: googleHelp[language],
      label: bi('Read Google Pay’s payment guidance', 'Google Pay का भुगतान मार्गदर्शन पढ़ें'),
    };
  if (portal === 'court')
    return {
      url: VIRTUAL_COURT_URL,
      label: bi('Open Virtual Courts', 'वर्चुअल कोर्ट खोलें'),
    };
  if (portal === 'other')
    return {
      url: nationalServices,
      label: bi('Browse national eChallan services', 'राष्ट्रीय ई-चालान सेवाएँ देखें'),
    };
  if (issue === 'debited' || issue === 'twice')
    return {
      url: portal === 'nextgen' ? nextgenPending : nationalPending,
      label: bi('Check the pending transaction', 'लंबित लेन-देन जाँचें'),
    };
  return {
    url: portal === 'nextgen' ? nextgenServices : nationalServices,
    label:
      issue === 'pending'
        ? bi('Check challan status', 'चालान की स्थिति जाँचें')
        : bi('Open eChallan receipt services', 'ई-चालान रसीद सेवाएँ खोलें'),
  };
}

/** Navigation guidance only. No transaction or vehicle identifiers are collected. */
export function paymentPlan(
  portal: PaymentPortal,
  issue: PaymentIssue,
  language: Language = 'en',
): PaymentPlan {
  const pendingCheck = issue === 'debited' || issue === 'twice';
  const steps: Bilingual[] = [];
  if (pendingCheck)
    steps.push(
      bi(
        'Check the existing transaction before paying again. A bank debit alone cannot confirm settlement of a challan.',
        'दोबारा भुगतान करने से पहले मौजूदा लेन-देन जाँचें। सिर्फ़ बैंक से पैसा कटने से चालान के भुगतान की पुष्टि नहीं होती।',
      ),
    );
  if (issue === 'pending')
    steps.push(
      bi(
        'Match the receipt to the challan number and check the issuing service before paying again. A third-party app may show a different status. Keep both records.',
        'दोबारा पैसे देने से पहले रसीद पर चालान नंबर मिलाएँ और जारी करने वाले विभाग की वेबसाइट पर स्थिति देखें। दूसरे ऐप में अलग स्थिति दिख सकती है। दोनों रिकॉर्ड रखें।',
      ),
    );

  if (portal === 'gpay') {
    steps.push(
      bi(
        'In Google Pay, open transaction history and select the original Traffic challans bill payment. This route is not for a direct transfer to someone’s UPI address.',
        'Google Pay में लेन-देन का इतिहास खोलें और ट्रैफ़िक चालान का मूल बिल भुगतान चुनें। किसी के UPI पते पर सीधे भेजे पैसे के लिए यह विकल्प लागू नहीं होता।',
      ),
    );
    if (issue === 'receipt') {
      steps.push(
        bi(
          'Save the bill-payment details. For an official challan receipt, open the issuing service independently and look for its receipt download.',
          'बिल भुगतान का विवरण सहेजें। चालान की आधिकारिक रसीद के लिए जारी करने वाले विभाग का पोर्टल अलग से खोलें और रसीद डाउनलोड करने का विकल्प देखें।',
        ),
      );
    } else if (issue === 'twice') {
      steps.push(
        bi(
          'Open each payment separately. Compare the challan numbers, transaction references and status shown for each attempt. Keep any refund updates.',
          'दोनों भुगतान अलग-अलग खोलें। दोनों के चालान नंबर, लेन-देन रेफ़रेंस नंबर और स्थिति मिलाएँ। रिफ़ंड से जुड़ी जानकारी सहेजें।',
        ),
      );
    } else {
      steps.push(
        bi(
          'For a failed payment, check your bank for the refund after the time shown. For a successful payment, check with the issuer after the time shown for it to receive the money.',
          'भुगतान विफल हो तो ऐप में बताई अवधि के बाद बैंक खाते में रिफ़ंड जाँचें। सफल हो तो पैसे पहुँचने की बताई अवधि के बाद चालान जारी करने वाले विभाग से पुष्टि करें।',
        ),
      );
      steps.push(
        bi(
          'If the refund or credit is still missing, choose Having issues → Payment issues → Raise dispute. Google lists a 90-day dispute window from payment for these two cases. Check its current terms.',
          'अगर रिफ़ंड नहीं आया या विभाग को पैसे नहीं मिले, तो “कोई समस्या आ रही है” → “पेमेंट से जुड़ी समस्याएं” → “शिकायत करें” चुनें। इन दो मामलों के लिए Google भुगतान से 90 दिन की अवधि बताता है। मौजूदा शर्तें देखें।',
        ),
      );
    }
  } else if (portal === 'court') {
    steps.push(
      bi(
        'Select the state on Virtual Courts. Search for the case, then choose View → Reprint. Complete verification on that site to retrieve an available receipt.',
        'वर्चुअल कोर्ट पर राज्य चुनें और मामला खोजें। View (विवरण) → Reprint (दोबारा प्रिंट) चुनें। रसीद उपलब्ध हो तो उसी वेबसाइट पर पहचान की पुष्टि करके उसे लें।',
      ),
    );
    steps.push(
      bi(
        'For a missing receipt or disputed payment, contact the relevant court or state finance or treasury department. Refund rules vary by High Court.',
        'रसीद न मिले या भुगतान में अंतर हो तो संबंधित अदालत या राज्य के वित्त या कोषागार विभाग से संपर्क करें। रिफ़ंड के नियम संबंधित उच्च न्यायालय पर निर्भर हैं।',
      ),
    );
  } else if (portal === 'nextgen' || portal === 'national') {
    steps.push(
      pendingCheck
        ? bi(
            'Use Check Pending Transaction on the service where you paid. Enter the details and captcha only on that portal, then check the transaction status.',
            'जिस पोर्टल पर भुगतान किया था, वहाँ Check Pending Transaction (लंबित लेन-देन जाँचें) खोलें। विवरण और कैप्चा सिर्फ़ उसी पोर्टल पर भरें और लेन-देन की स्थिति देखें।',
          )
        : issue === 'pending'
          ? bi(
              'Choose Check Pending Challan Status and compare the result with your receipt. Save a dated screenshot if the challan still appears pending.',
              'Check Pending Challan Status (लंबित चालान की स्थिति) चुनें और नतीजा रसीद से मिलाएँ। चालान अब भी लंबित दिखे तो तारीख़ सहित स्क्रीनशॉट लें।',
            )
          : bi(
              'Choose Download Payment Receipt. A challan printout alone cannot confirm payment. If the portal directs you to another official service for your state, follow that instruction.',
              'Download Payment Receipt (भुगतान रसीद डाउनलोड करें) चुनें। सिर्फ़ चालान के प्रिंट से भुगतान की पुष्टि नहीं होती। पोर्टल आपके राज्य के लिए किसी दूसरी आधिकारिक सेवा पर भेजे तो उसके निर्देश मानें।',
            ),
    );
  } else {
    steps.push(
      bi(
        'Identify the original service from your receipt or transaction history, then reach it through the issuing authority. The national link is a starting point, not a lookup for every service.',
        'रसीद या लेन-देन के इतिहास से मूल सेवा पहचानें। उस तक जारी करने वाले विभाग की वेबसाइट से पहुँचें। राष्ट्रीय पोर्टल से शुरुआत कर सकते हैं, लेकिन वहाँ हर सेवा का रिकॉर्ड नहीं मिलता।',
      ),
    );
  }

  if (issue === 'twice')
    steps.push(
      bi(
        'Ask the receiving authority and bank to reconcile both attempts. Two debits do not by themselves establish a duplicate challan. Any refund eligibility and timing must be confirmed by the responsible service.',
        'भुगतान लेने वाले विभाग और बैंक से दोनों प्रयासों का मिलान करने को कहें। दो बार पैसा कटने से यह साबित नहीं होता कि दो चालान बने हैं। रिफ़ंड मिलेगा या नहीं और कब, इसकी पुष्टि संबंधित सेवा से करें।',
      ),
    );
  else if (portal !== 'court' && portal !== 'gpay')
    steps.push(
      bi(
        'If unresolved, contact the original service through its official support channel. Ask it to check the transaction reference and confirm the next step. Keep your ticket number.',
        'समस्या बनी रहे तो मूल सेवा के आधिकारिक सहायता केंद्र से संपर्क करें। उनसे लेन-देन का रेफ़रेंस नंबर जाँचने और अगला क़दम बताने को कहें। शिकायत का टिकट नंबर सहेजें।',
      ),
    );
  return {
    title: paymentIssues.find((item) => item.id === issue)!.label,
    steps,
    destination: paymentDestination(portal, issue, language),
    records: [
      bi('Challan number and original payment service', 'चालान नंबर और मूल भुगतान सेवा'),
      bi('Date, amount and bank or UPI transaction reference', 'तारीख़, राशि और बैंक या UPI का लेन-देन रेफ़रेंस नंबर'),
      issue === 'twice'
        ? bi(
            'Both attempts and their separate receipts or error records',
            'दोनों प्रयासों की अलग-अलग रसीदें या त्रुटि के रिकॉर्ड',
          )
        : bi(
            'Receipt, error message or transaction status, if available',
            'रसीद, त्रुटि संदेश या लेन-देन की स्थिति, जो भी उपलब्ध हो',
          ),
      bi(
        'Dated screenshot of the official status. Before sharing, redact unrelated bank details.',
        'आधिकारिक स्थिति का तारीख़ सहित स्क्रीनशॉट। साझा करने से पहले बैंक के असंबंधित विवरण छिपाएँ।',
      ),
    ],
  };
}

export function paymentChecklist(portal: PaymentPortal, issue: PaymentIssue, language: Language): string {
  const plan = paymentPlan(portal, issue, language);
  return [
    pick(language, bi('Challan Jaanch · payment follow-up checklist', 'चालान जाँच · भुगतान पूछताछ सूची')),
    pick(language, paymentPortals.find((item) => item.id === portal)!.label),
    pick(language, plan.title),
    '',
    pick(language, paymentFraudWarning),
    '',
    ...plan.steps.map((step, i) => `${i + 1}. ${pick(language, step)}`),
    '',
    pick(
      language,
      bi(
        'Keep these records private. Never send OTPs, PINs, passwords or full account numbers.',
        'ये रिकॉर्ड निजी रखें। OTP, PIN, पासवर्ड या पूरा खाता नंबर कभी न भेजें।',
      ),
    ),
    ...plan.records.map((record) => `• ${pick(language, record)}`),
    '',
    plan.destination.url,
    '',
    pick(
      language,
      bi(
        'Prepared locally. No payment verified, refund requested or complaint submitted.',
        'इसी ब्राउज़र में तैयार। न भुगतान सत्यापित हुआ, न वापसी माँगी गई, न शिकायत जमा हुई।',
      ),
    ),
  ].join('\n');
}
