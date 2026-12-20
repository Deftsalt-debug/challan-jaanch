'use client';

import { useEffect, useRef, useState } from 'react';
import { guideText as guideFor } from '../lib/guide-text';
import type { Stage } from '../lib/workflow';
import type { Outcome } from '../lib/case-types';
import { localeTag, t, type Language } from '../lib/i18n';
import { GRIEVANCE_STATUS_URL, GRIEVANCE_URL, LOK_ADALAT_URL, VIRTUAL_COURT_URL } from '../lib/routes';
import { OFFICIAL_ECHALLAN_URL, CYBERCRIME_REPORT_URL, CHAKSHU_URL } from '../lib/safety-links';
import { DialogHeader, Modal } from './Modal';
import { Icon } from './Icon';

interface GuidanceProps {
  language: Language;
  onClose: () => void;
}

function Listen({ text, language }: { text: string; language: Language }) {
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [state, change] = useState<'ready' | 'reading' | 'error'>('ready');
  useEffect(
    () => () => {
      if (active.current) {
        active.current = null;
        window.speechSynthesis?.cancel();
      }
    },
    [],
  );
  function toggle() {
    if (active.current) {
      active.current = null;
      window.speechSynthesis.cancel();
      change('ready');
      return;
    }
    try {
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = localeTag[language];
      speech.rate = 0.94;
      const finish = (error = false) => {
        if (active.current !== speech) return;
        active.current = null;
        change(error ? 'error' : 'ready');
      };
      speech.onend = () => finish();
      speech.onerror = () => finish(true);
      active.current = speech;
      change('reading');
      window.speechSynthesis.speak(speech);
    } catch {
      active.current = null;
      change('error');
    }
  }
  return (
    <div>
      <button className="text-button" aria-pressed={state === 'reading'} onClick={toggle}>
        <Icon name={state === 'reading' ? 'pause' : 'speaker'} />
        {state === 'reading' ? t(language, 'Stop', 'रोकें') : t(language, 'Listen', 'सुनें')}
      </button>
      {state === 'error' && (
        <p className="help" role="status">
          {t(
            language,
            'Audio is unavailable. The same instructions are above.',
            'ऑडियो नहीं चल पाया। ऊपर वही निर्देश लिखे हैं।',
          )}
        </p>
      )}
    </div>
  );
}

export function HowItWorksDrawer({
  language,
  onClose,
  stage,
  outcome,
}: GuidanceProps & { stage: Stage; outcome?: Outcome }) {
  const guideText = guideFor(stage, language, outcome);
  const topics = [
    [
      t(language, 'What should I have ready?', 'जाँच के लिए क्या चाहिए?'),
      t(
        language,
        'For a vehicle check, use the notice, the original traffic photo and your registration certificate. For two notices, look for distinct challan numbers, a capture ID, date, time, camera code and amount on each.',
        'वाहन की जाँच के लिए चालान, मूल ट्रैफ़िक फ़ोटो और पंजीकरण प्रमाणपत्र देखें। दो चालान की तुलना के लिए दोनों में अलग चालान नंबर, कैप्चर आईडी, तारीख़, समय, कैमरा कोड और राशि देखें।',
      ),
    ],
    [
      t(language, 'What if I can’t read the photo?', 'फ़ोटो साफ़ न दिखे तो क्या करूँ?'),
      t(
        language,
        'Mark the source unclear and confirm what you could read. Leave missing details blank. If there is too little evidence, the app explains what to check next and withholds the report.',
        'स्रोत को अस्पष्ट चुनें और जो पढ़ पाए उसकी पुष्टि करें। जो न मिला उसे ख़ाली छोड़ें। प्रमाण कम होने पर ऐप अगला क़दम बताएगा और रिपोर्ट नहीं बनाएगा।',
      ),
    ],
    [
      t(language, 'Can I trust a message with an official link?', 'सरकारी लिंक वाला संदेश भरोसेमंद है?'),
      t(
        language,
        'An address alone cannot prove who sent a message. Use Official links to open the service independently. Check messages as text only. Never paste an OTP, password or banking details.',
        'सिर्फ़ पते से भेजने वाले की पहचान तय नहीं होती। सरकारी लिंक से सेवा अलग से खोलें। संदेश का सिर्फ़ पाठ जाँचें। OTP, पासवर्ड या बैंक विवरण न डालें।',
      ),
    ],
    [
      t(language, 'What stays on this device?', 'इस डिवाइस पर क्या रहता है?'),
      t(
        language,
        'Manual checks and message analysis happen in this tab. Reloading clears the case. Only language and theme preferences are saved. Files you download, clipboard copies and calendar entries remain wherever you put them.',
        'ख़ुद की गई जाँच और संदेश का विश्लेषण इसी टैब में होता है। पेज दोबारा खोलने पर केस मिट जाता है। केवल भाषा और थीम सहेजी जाती हैं। डाउनलोड, क्लिपबोर्ड की कॉपी और कैलेंडर की प्रविष्टियाँ आपके पास रहती हैं।',
      ),
    ],
    [
      t(language, 'How does AI reading work?', 'AI से दस्तावेज़ कैसे पढ़े जाते हैं?'),
      t(
        language,
        'Where enabled, it sends the selected files to OpenAI only with your permission. Filenames are replaced, but everything in the files can travel. Use copies with private details covered. Response storage is off, but provider retention policies still apply. Review every reading. Fixed rules run the comparison.',
        'जहाँ सुविधा उपलब्ध हो, आपकी अनुमति पर चुनी गई फ़ाइलें OpenAI को जाती हैं। फ़ाइलों के नाम बदलते हैं पर पूरी सामग्री जा सकती है। निजी जानकारी ढककर कॉपी इस्तेमाल करें। जवाब सहेजना बंद है, फिर भी सेवा की डेटा रखने की नीति लागू होती है। हर मान जाँचें। तय नियम तुलना करते हैं।',
      ),
    ],
    [
      t(language, 'What can I send to an authority?', 'विभाग को क्या भेज सकता हूँ?'),
      t(
        language,
        'Review the summary, choose which identifiers to show and approve the copy. The national form has space for a short description and requests an image. Follow the instructions on your own portal. Keep original evidence unchanged.',
        'सार की जाँच करें, तय करें कि कौन से पहचान नंबर दिखें और कॉपी को मंज़ूरी दें। राष्ट्रीय फ़ॉर्म में छोटा विवरण और तस्वीर माँगी जाती है। अपने पोर्टल के निर्देश मानें। मूल प्रमाण में बदलाव न करें।',
      ),
    ],
    [
      t(language, 'How is the date estimated?', 'तारीख़ का अनुमान कैसे लगता है?'),
      t(
        language,
        'The tool adds 45 calendar days to eligible issue dates under the 2026 change to Rule 167. Your notice, state procedure and current case status matter. Verify the actual deadline directly with the issuing authority.',
        'नियम 167 में 2026 के बदलाव के अनुसार पात्र चालान की जारी तारीख़ में 45 दिन जोड़े जाते हैं। अपने नोटिस, राज्य की प्रक्रिया और केस की स्थिति देखें। सही समय-सीमा जारी करने वाले विभाग से जाँचें।',
      ),
    ],
    [
      t(language, 'About this tool', 'इस टूल के बारे में'),
      t(
        language,
        'Challan Jaanch is independent. It compares what you enter in this browser. It cannot read live government records, make legal decisions, file complaints or confirm payment. The Mumbai car scene is an AI illustration of the fictional example.',
        'चालान जाँच स्वतंत्र है। यह इसी ब्राउज़र में भरी गई जानकारी की तुलना करता है। ऐप सरकारी रिकॉर्ड नहीं पढ़ता, क़ानूनी फ़ैसले नहीं करता और न ही शिकायत या भुगतान की पुष्टि करता है। मुंबई की कार वाला चित्र काल्पनिक उदाहरण के लिए AI ने बनाया है।',
      ),
    ],
  ];
  return (
    <Modal open onClose={onClose} labelledBy="guide-title" placement="drawer">
      <div>
        <DialogHeader
          id="guide-title"
          title={t(language, 'How it works', 'यह कैसे काम करता है')}
          onClose={onClose}
          closeLabel={t(language, 'Close guide', 'मदद बंद करें')}
        />
        <div className="dialog-body">
          <p className="body-copy">{guideText}</p>
          <Listen text={guideText} key={guideText} language={language} />
          <div className="mt-4">
            {topics.map(([question, answer]) => (
              <details key={question} className="disclosure">
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function OfficialLinks({ language, onClose }: GuidanceProps) {
  const links = [
    [OFFICIAL_ECHALLAN_URL, t(language, 'Check challan status', 'चालान की स्थिति जाँचें')],
    [GRIEVANCE_URL, t(language, 'Raise a grievance', 'शिकायत दर्ज करें')],
    [GRIEVANCE_STATUS_URL, t(language, 'Track a grievance ticket', 'शिकायत टिकट की स्थिति देखें')],
    [VIRTUAL_COURT_URL, t(language, 'Find a case in Virtual Courts', 'वर्चुअल कोर्ट में केस खोजें')],
    [LOK_ADALAT_URL, t(language, 'Read about Lok Adalat', 'लोक अदालत की जानकारी लें')],
    [
      CHAKSHU_URL,
      t(language, 'Report a suspicious call or message to Chakshu', 'चक्षु पर संदिग्ध कॉल या संदेश की सूचना दें'),
    ],
    [CYBERCRIME_REPORT_URL, t(language, 'Report cybercrime', 'साइबर अपराध की शिकायत करें')],
  ];
  return (
    <Modal open onClose={onClose} labelledBy="official-title" placement="drawer">
      <div>
        <DialogHeader
          id="official-title"
          title={t(language, 'Official links', 'सरकारी लिंक')}
          onClose={onClose}
          closeLabel={t(language, 'Close links', 'लिंक बंद करें')}
        />
        <div className="dialog-body">
          <p className="body-copy">
            {t(
              language,
              'Use the service named on your notice. Each link opens in a new tab without sending your case details.',
              'अपने नोटिस पर दी सेवा चुनें। लिंक अलग टैब में खुलेगा। आपके केस का विवरण नहीं भेजा जाएगा।',
            )}
          </p>
          <div className="directory mt-4">
            {links.map(([url, label]) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {label}
                <span className="help">{new URL(url).hostname}</span>
              </a>
            ))}
          </div>
          <p className="callout callout-warn mt-5">
            {t(
              language,
              'Lost money to a scam? From a trusted device, call 1930 and contact your bank now.',
              'ठगी में पैसे गए हैं? भरोसेमंद फ़ोन से तुरंत 1930 पर कॉल करें और बैंक को बताएँ।',
            )}
          </p>
        </div>
      </div>
    </Modal>
  );
}
