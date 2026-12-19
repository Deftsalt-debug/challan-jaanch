'use client';

import { cases } from '../../lib/cases';
import { type Language, pick, t } from '../../lib/i18n';
import { PaymentHelp } from '../PaymentHelp';
import { ExampleSlip } from '../ExampleSlip';

interface HomeProps {
  language: Language;
  onStartCase: (id: string) => void;
  onUpload: () => void;
  onScam: () => void;
}

export function Home({ language, onStartCase, onUpload, onScam }: HomeProps) {
  return (
    <>
      <section className="container-x landing">
        <div className="landing-intro">
          <p className="kicker">{t(language, 'Independent eChallan check', 'स्वतंत्र ई-चालान जाँच')}</p>
          <h1>
            {language === 'hi' ? (
              <>
                क्या चालान आपके <span>रिकॉर्ड से मेल खाता है?</span>
              </>
            ) : (
              <>
                Does this challan <span>match your records?</span>
              </>
            )}
          </h1>
          <p className="landing-description">
            {t(
              language,
              'Compare a number plate and vehicle type, look for a duplicate or check a message for signs of a scam.',
              'नंबर प्लेट और वाहन का प्रकार मिलाएँ, दोहरे चालान की जाँच करें या संदेश में ठगी के संकेत पहचानें।',
            )}
          </p>
          <div className="landing-actions">
            <button onClick={onUpload} className="btn btn-primary btn-lg">
              {t(language, 'Check my challan', 'मेरा चालान जाँचें')}
              <span aria-hidden>→</span>
            </button>
            <button onClick={onScam} className="btn btn-secondary btn-lg">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                width="19"
                height="19"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2ZM7 8h10M7 13h6" />
              </svg>
              {t(language, 'Check a message', 'संदेश जाँचें')}
            </button>
          </div>
          <p className="local-note">
            <svg
              aria-hidden
              viewBox="0 0 18 20"
              width="15"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <rect x="2" y="8" width="14" height="11" rx="2" />
              <path d="M5 8V5a4 4 0 1 1 8 0v3M9 12v3" />
            </svg>
            {t(
              language,
              'Manual checks stay in this tab. Sending files for AI reading needs your permission.',
              'ख़ुद की गई जाँच इसी टैब में रहती है। AI से फ़ाइलें पढ़वाने के लिए आपकी अनुमति चाहिए।',
            )}
          </p>
        </div>
        <ExampleSlip language={language} onClick={() => onStartCase('wrong-vehicle')} />
        <PaymentHelp language={language} />
      </section>
      <section className="case-library">
        <div className="container-x library-grid">
          <div>
            <h2 className="h2">{t(language, 'Try a sample case', 'उदाहरण से समझें')}</h2>
            <p className="help mt-2">
              {t(
                language,
                'Use fictional records to see which differences you can document and when a photo is too blurry to tell.',
                'काल्पनिक रिकॉर्ड से जानें कि किन फ़र्क़ों को दर्ज किया जा सकता है और कब धुँधली फ़ोटो से कुछ तय नहीं किया जा सकता।',
              )}
            </p>
          </div>
          <div>
            {Object.values(cases).map((fixture, index) => (
              <button key={fixture.id} className="sample-row" onClick={() => onStartCase(fixture.kind)}>
                <span className="mono">0{index + 1}</span>
                <span>{pick(language, fixture.title)}</span>
                <span aria-hidden>→</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="container-x about-checks">
        <details>
          <summary>{t(language, 'What can this check tell me?', 'इस जाँच से क्या पता चलता है?')}</summary>
          <p>
            {t(
              language,
              'Confirm each value against your records. If the comparison finds a clear mismatch, you can download a summary with the supporting facts. Only the issuing authority can confirm validity and next steps. This app cannot pay or file anything.',
              'अपने रिकॉर्ड से हर मान की पुष्टि करें। यदि तुलना में स्पष्ट अंतर मिले तो आप तथ्यों का सार डाउनलोड कर सकते हैं। वैधता और अगले कदम की पुष्टि जारी करने वाला विभाग ही कर सकता है। यहाँ भुगतान या शिकायत दर्ज नहीं होती।',
            )}
          </p>
          <p>
            {t(
              language,
              'Messages are checked as plain text. Links stay closed. No result can verify the sender. Never enter passwords, payment details or one-time codes.',
              'संदेश सादे पाठ की तरह जाँचे जाते हैं। लिंक नहीं खोले जाते। जाँच भेजने वाले की पहचान की पुष्टि नहीं कर सकती। पासवर्ड, भुगतान का विवरण या OTP कभी न भरें।',
            )}
          </p>
        </details>
        <details>
          <summary>
            {t(language, 'Where does the 45-day estimate come from?', '45 दिनों का अनुमान कहाँ से आता है?')}
          </summary>
          <p>
            {t(
              language,
              'The ministry reported about 3.93 crore challans and 3.07 lakh complaints for 2025. Its March 2026 answer describes a 45-day window under Rule 167. Check your notice, the official portal and the issuing state’s procedure before relying on any date.',
              'मंत्रालय ने 2025 में लगभग 3.93 करोड़ चालान और 3.07 लाख शिकायतें दर्ज होने की जानकारी दी। मार्च 2026 के उत्तर में नियम 167 के अंतर्गत 45 दिनों का उल्लेख है। किसी भी तारीख़ पर भरोसा करने से पहले अपना चालान, आधिकारिक पोर्टल और संबंधित राज्य की प्रक्रिया जाँचें।',
            )}
          </p>
          <a
            href="https://sansad.in/getFile/annex/270/AU3764_TntZ75.pdf?source=pqars"
            target="_blank"
            rel="noreferrer"
          >
            {t(language, 'Rajya Sabha answer, 25 March 2026 ↗', 'राज्यसभा उत्तर, 25 मार्च 2026 ↗')}
          </a>
        </details>
      </div>
    </>
  );
}
