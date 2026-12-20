'use client';

import { useRef, useState } from 'react';
import {
  CERT_IN_ECHALLAN_ADVISORY_URL,
  inspectChallanMessage,
  responseSteps,
  safetyLinks,
  type InspectedDestination,
  type ScamChannel,
  type ScamInput,
} from '../lib/scam-shield';
import { bi, pick, t, type Language } from '../lib/i18n';
import { CopyAction } from './CopyAction';
import { Icon } from './Icon';

type SampleKey = 'apk' | 'link' | 'upi' | 'secret' | 'official';

function samplesFor(
  language: Language,
): Record<SampleKey, { label: string; channel: ScamChannel; message: string }> {
  return {
    apk: {
      label: t(language, 'Fake APK lure', 'नकली APK जाल'),
      channel: 'whatsapp',
      message: t(
        language,
        'Traffic challan pending ₹1,000. Download M-Parivahan app now: https://mparivahan-pay.example/RTO-Challan.apk Pay today to avoid licence suspension.',
        'आपका ट्रैफिक चालान ₹1,000 बाकी है। अभी M-Parivahan ऐप डाउनलोड करें: https://mparivahan-pay.example/RTO-Challan.apk लाइसेंस रद्द होने से बचने के लिए आज ही भुगतान करें।',
      ),
    },
    link: {
      label: t(language, 'Lookalike payment link', 'नकली भुगतान लिंक'),
      channel: 'sms',
      message: t(
        language,
        'FINAL WARNING: Police eChallan due today. Pay ₹2,000 at http://echallan-parivahan.example/pay within 2 hours or your vehicle will be seized.',
        'अंतिम चेतावनी: पुलिस ई-चालान आज देय है। 2 घंटे के अंदर http://echallan-parivahan.example/pay पर ₹2,000 भुगतान करें वरना वाहन ज़ब्त कर लिया जाएगा।',
      ),
    },
    upi: {
      label: t(language, 'Pay to a UPI ID', 'UPI आईडी पर भुगतान'),
      channel: 'whatsapp',
      message: t(
        language,
        'Traffic Police notice: challan ₹1,500 pending on your vehicle. Send payment to trafficfine.rto@ybl today and reply with screenshot.',
        'ट्रैफिक पुलिस सूचना: आपके वाहन पर ₹1,500 का चालान बाकी है। आज ही trafficfine.rto@ybl पर भुगतान भेजें और स्क्रीनशॉट के साथ जवाब दें।',
      ),
    },
    secret: {
      label: t(language, 'Caller asks for OTP', 'कॉल पर OTP माँगा गया'),
      channel: 'call',
      message: t(
        language,
        'Caller says they are traffic police and asks me to share the OTP and UPI PIN to cancel a challan.',
        'कॉल करने वाला ख़ुद को यातायात पुलिस बता रहा है और चालान रद्द करने के लिए ओटीपी तथा यूपीआई पिन बताने को कह रहा है।',
      ),
    },
    official: {
      label: t(language, 'Known official hostname', 'जाना-पहचाना आधिकारिक पता'),
      channel: 'other',
      message: t(
        language,
        'I independently typed https://echallan.parivahan.gov.in/index/check-challan-status to check whether a challan exists.',
        'मैंने ख़ुद https://echallan.parivahan.gov.in/index/check-challan-status टाइप करके जाँचा कि कोई चालान है या नहीं।',
      ),
    },
  };
}

const empty: ScamInput = {
  message: '',
  channel: 'whatsapp',
  clicked: false,
  downloaded: false,
  installed: false,
  grantedPermissions: false,
  paid: false,
  sharedCredentials: false,
};
const channels = {
  whatsapp: bi('WhatsApp', 'WhatsApp'),
  sms: bi('SMS', 'एसएमएस'),
  call: bi('Call', 'कॉल'),
  email: bi('Email', 'ईमेल'),
  other: bi('Other', 'अन्य'),
} satisfies Record<ScamChannel, ReturnType<typeof bi>>;

const events = [
  ['clicked', bi('Opened the link', 'लिंक खोला')],
  ['downloaded', bi('Downloaded a file or APK', 'फ़ाइल या APK डाउनलोड की')],
  ['installed', bi('Installed an app or APK', 'ऐप या APK इंस्टॉल की')],
  [
    'grantedPermissions',
    bi(
      'Shared my screen or allowed remote, SMS, Accessibility or VPN access',
      'स्क्रीन साझा की या रिमोट, SMS, Accessibility या VPN की अनुमति दी',
    ),
  ],
  [
    'sharedCredentials',
    bi('Shared an OTP, PIN, password, card number or CVV', 'OTP, PIN, पासवर्ड, कार्ड नंबर या CVV बताया'),
  ],
  ['paid', bi('Sent money', 'पैसे भेजे')],
] as const;

const hostLabels = {
  official: bi('Known host only', 'सिर्फ़ पता परिचित है'),
  government: bi('Government domain ending', 'अंत में सरकारी डोमेन'),
  lookalike: bi('Possible lookalike', 'असली जैसा संदिग्ध पता'),
  unverified: bi('Unverified address', 'अपुष्ट पता'),
};

function HostList({ language, hosts }: { language: Language; hosts: InspectedDestination[] }) {
  if (!hosts.length) return null;
  return (
    <section className="assist-hosts" aria-labelledby="host-title">
      <h3 className="h3" id="host-title">
        {t(language, 'Websites in the message', 'संदेश में मिले वेब पते')}
      </h3>
      <p className="help">
        {t(
          language,
          'Only host names are shown. No links were opened.',
          'सिर्फ़ वेबसाइट के नाम दिखाए गए हैं। कोई लिंक नहीं खोला गया।',
        )}
      </p>
      <ul>
        {hosts.map((host) => (
          <li key={host.hostname + '|' + host.classification}>
            <code dir="ltr">{host.hostname}</code>
            <span className="help">{pick(language, hostLabels[host.classification])}</span>
            <p className="body-copy">{pick(language, host.explanation)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ScamShield({ language, onBack }: { language: Language; onBack: () => void }) {
  const [draft, setDraft] = useState<ScamInput>(empty);
  const [sample, setSample] = useState<SampleKey>();
  const examples = useRef<HTMLDetailsElement>(null);
  const origin = useRef<HTMLSelectElement>(null);
  const result = useRef<HTMLElement>(null);
  const samples = samplesFor(language);
  // Only the fictional text follows a language change. Never translate or save the citizen's own text.
  const input = sample ? { ...draft, message: samples[sample].message } : draft;
  const actions = events.filter(([key]) => input[key]).map(([, label]) => pick(language, label));
  const started = Boolean(input.message.trim() || actions.length);
  const canTrySample = !actions.length && !draft.message.trim();
  const assessment = inspectChallanMessage(input);
  const emergency = assessment.track === 'emergency';
  const compromised = input.installed || input.grantedPermissions;
  const steps = responseSteps(input).map((step) => pick(language, step));
  const links = safetyLinks(input);
  const level =
    assessment.outcome === 'danger'
      ? t(language, 'High risk', 'उच्च जोखिम')
      : assessment.outcome === 'suspicious'
        ? t(language, 'Check carefully', 'ध्यान से जाँचें')
        : t(language, 'Sender unverified', 'भेजने वाले की पहचान अपुष्ट');
  const hosts = Array.from(
    new Map(
      assessment.destinations.map((host) => [host.hostname + '|' + host.classification, host]),
    ).values(),
  );

  // Keep pasted prose, paths, query strings, UPI addresses and free-text signal details out of the copy.
  const brief = [
    t(language, 'Challan Jaanch · safety brief', 'चालान जाँच · सुरक्षा सार'),
    sample && t(language, 'Fictional example', 'काल्पनिक उदाहरण'),
    [t(language, 'Channel', 'माध्यम'), pick(language, channels[input.channel])].join(' · '),
    [
      t(language, 'Reported actions', 'बताई गई घटनाएँ'),
      actions.join(', ') || t(language, 'None selected', 'कुछ नहीं चुना'),
    ].join(' · '),
    [level, pick(language, assessment.headline)].join(' · '),
    ...assessment.signals.map((signal) => '• ' + pick(language, signal.title)),
    hosts.length > 0 && t(language, '\nWebsite names', '\nवेबसाइट के नाम'),
    ...hosts.map(
      (host) =>
        host.hostname.replaceAll('.', '[.]') + ' · ' + pick(language, hostLabels[host.classification]),
    ),
    t(language, '\nNext steps', '\nअगले क़दम'),
    ...steps.map((step, i) => i + 1 + '. ' + step),
    ...links.map((link) => '\n' + pick(language, link.label) + '\n' + link.url),
    t(
      language,
      '\nThe sender has not been authenticated. No report was filed.',
      '\nभेजने वाले की पहचान की पुष्टि नहीं हुई। कोई शिकायत दर्ज नहीं हुई।',
    ),
  ]
    .filter(Boolean)
    .join('\n');

  function clear(leave: boolean) {
    setDraft(empty);
    setSample(undefined);
    if (examples.current) examples.current.open = false;
    if (leave) onBack();
    else origin.current?.focus();
  }

  function showResult() {
    result.current?.focus({ preventScroll: true });
    result.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="frame workspace assist-tool">
      <header className="page-heading">
        <div className="assist-title">
          <h1>{t(language, 'Check a message', 'संदेश जाँचें')}</h1>
          <button type="button" className="text-button" onClick={() => clear(true)}>
            <Icon name="prev" size={17} />
            {started ? t(language, 'Clear and leave', 'मिटाकर वापस जाएँ') : t(language, 'Back', 'वापस')}
          </button>
        </div>
        <p className="lede">
          {t(
            language,
            'Keep the link closed. If you sent money, call 1930 and contact your bank now from a trusted phone.',
            'लिंक न खोलें। पैसे भेज दिए हैं तो भरोसेमंद फ़ोन से तुरंत 1930 पर कॉल करें और बैंक को सूचना दें।',
          )}
        </p>
      </header>

      <div className="assist-layout">
        <section
          className="assist-fields"
          aria-label={t(language, 'Message and actions', 'संदेश और आपकी कार्रवाई')}
        >
          <div>
            <label className="field-label" htmlFor="scam-channel">
              {t(language, 'How did it arrive?', 'यह कैसे आया?')}
            </label>
            <select
              id="scam-channel"
              className="select"
              ref={origin}
              value={input.channel}
              onChange={(event) => setDraft({ ...draft, channel: event.target.value as ScamChannel })}
            >
              {Object.entries(channels).map(([key, label]) => (
                <option key={key} value={key}>
                  {pick(language, label)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="scam-message">
              {t(language, 'Message text', 'संदेश का पाठ')}{' '}
              <span className="help">{t(language, 'Optional', 'वैकल्पिक')}</span>
            </label>
            <p id="scam-privacy" className="help">
              {t(
                language,
                'Remove names, codes and account details first. This check stays in this tab and clears when you leave this screen.',
                'पहले नाम, कोड और खाते की जानकारी हटा दें। यह जाँच इसी टैब में रहती है और यह स्क्रीन छोड़ने पर मिट जाती है।',
              )}
            </p>
            <textarea
              id="scam-message"
              rows={4}
              value={input.message}
              maxLength={3000}
              aria-describedby="scam-privacy"
              placeholder={t(
                language,
                'Paste the wording, or describe the call…',
                'संदेश चिपकाएँ या कॉल पर क्या कहा गया, लिखें…',
              )}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                setSample(undefined);
                setDraft({ ...draft, message: event.target.value });
              }}
            />
            {input.message.trim() && (
              <button
                type="button"
                className="assist-snapshot"
                data-level={assessment.outcome}
                aria-controls="message-result"
                onClick={showResult}
              >
                <Icon name={assessment.outcome === 'unverified' ? 'shield' : 'warn'} size={19} />
                <span>
                  {level}
                  {t(language, ' · See next steps', ' · अगले क़दम देखें')}
                </span>
                <Icon name="down" size={17} />
              </button>
            )}
            <div className="assist-caption help">
              {started && (
                <button type="button" className="text-button delete" onClick={() => clear(false)}>
                  <Icon name="delete" size={17} />
                  {t(language, 'Clear this check', 'यह जाँच मिटाएँ')}
                </button>
              )}
              <span dir="ltr">{input.message.length} / 3000</span>
            </div>
            {sample && <p className="status-text">{t(language, 'Fictional example', 'काल्पनिक उदाहरण')}</p>}
            {input.message.length === 3000 && (
              <p className="help" role="status">
                {t(
                  language,
                  'Only the first 3,000 characters are included. Check any remaining text separately.',
                  'सिर्फ़ पहले 3,000 अक्षर शामिल हैं। बाकी पाठ अलग से जाँचें।',
                )}
              </p>
            )}
            <details className="assist-examples" ref={examples}>
              <summary>{t(language, 'Try a fictional message', 'काल्पनिक संदेश आज़माएँ')}</summary>
              {!canTrySample && (
                <p className="help">
                  {t(
                    language,
                    'Clear this check first to keep your details separate from the sample.',
                    'उदाहरण को अपनी जानकारी से अलग रखने के लिए पहले यह जाँच मिटाएँ।',
                  )}
                </p>
              )}
              <div className="assist-samples">
                {(Object.keys(samples) as SampleKey[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    disabled={!canTrySample}
                    onClick={() => {
                      setSample(key);
                      setDraft({ ...empty, channel: samples[key].channel });
                      if (examples.current) examples.current.open = false;
                      showResult();
                    }}
                  >
                    {samples[key].label}
                    <Icon name="next" size={16} />
                  </button>
                ))}
              </div>
            </details>
          </div>

          <fieldset className="assist-events" aria-describedby="scam-actions-help">
            <legend className="h3">{t(language, 'What happened?', 'क्या हुआ?')}</legend>
            <p className="help" id="scam-actions-help">
              {t(
                language,
                'Select everything that happened, even if you wrote it above. You can leave the message blank.',
                'जो हुआ, वह सब चुनें, भले ही ऊपर लिख चुके हों। संदेश ख़ाली छोड़ सकते हैं।',
              )}
            </p>
            <div>
              {events.map(([key, label]) => (
                <label key={key} className="check-row">
                  <input
                    type="checkbox"
                    checked={input[key]}
                    onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })}
                  />
                  {pick(language, label)}
                </label>
              ))}
            </div>
          </fieldset>
          {started && (
            <div className="actions assist-jump">
              <button
                className="btn primary"
                type="button"
                aria-controls="message-result"
                onClick={showResult}
              >
                {t(language, 'View warning signs', 'चेतावनी के संकेत देखें')}
                <Icon name="down" size={17} />
              </button>
            </div>
          )}
        </section>

        <section
          id="message-result"
          className="assist-answer"
          ref={result}
          tabIndex={-1}
          aria-labelledby="scam-heading"
        >
          <div
            className="assist-banner"
            data-level={started ? assessment.outcome : undefined}
            role={emergency ? 'alert' : 'status'}
            aria-atomic="true"
          >
            <p className="assist-kind">
              <Icon name={started && assessment.outcome !== 'unverified' ? 'warn' : 'shield'} size={21} />
              {started ? level : t(language, 'Independent check', 'स्वतंत्र जाँच')}
            </p>
            <h2 id="scam-heading" className="h2">
              {started
                ? pick(language, assessment.headline)
                : t(language, 'Check the challan separately', 'चालान अलग से जाँचें')}
            </h2>
            {compromised ? (
              <p className="assist-urgent">
                {t(
                  language,
                  'Disconnect the affected phone. Call 1930 and your bank from a different, trusted device.',
                  'प्रभावित फ़ोन का इंटरनेट बंद करें। दूसरे भरोसेमंद फ़ोन से 1930 और अपने बैंक को कॉल करें।',
                )}
              </p>
            ) : (
              !emergency && (
                <p className="body-copy">
                  {started
                    ? pick(language, assessment.explanation)
                    : t(
                        language,
                        'A real challan cannot prove who sent the message. Open the official service yourself. Never install an APK from a message.',
                        'असली चालान मिलने से संदेश भेजने वाले की पहचान साबित नहीं होती। आधिकारिक सेवा ख़ुद खोलें। संदेश में मिली APK कभी इंस्टॉल न करें।',
                      )}
                </p>
              )
            )}
          </div>
          {emergency && !compromised && (
            <a className="btn danger assist-phone" href="tel:1930">
              <Icon name="phone" size={19} />
              {t(language, 'Call 1930 now', 'अभी 1930 पर कॉल करें')}
            </a>
          )}
          {started && !sample && !emergency && (
            <p className="help mt-3">
              {t(
                language,
                'Shared details, gave access or sent money? Select it under “What happened?” for urgent steps.',
                'जानकारी या स्क्रीन साझा की या पैसे भेजे? तुरंत क्या करें, यह देखने के लिए “क्या हुआ?” में सही विकल्प चुनें।',
              )}
            </p>
          )}
          {started && (
            <ol className="assist-steps">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}

          <div className="assist-links">
            {links.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                <span>
                  <small>{pick(language, link.purpose)}</small>
                  {pick(language, link.label)}
                </span>
                <Icon name="external" size={17} />
              </a>
            ))}
          </div>
          {started && (
            <>
              <HostList language={language} hosts={hosts} />
              {assessment.signals.length > 0 && (
                <section className="assist-signals" aria-labelledby="signal-title">
                  <h3 id="signal-title" className="h3">
                    {t(language, 'Why it was flagged', 'चेतावनी क्यों मिली')}
                  </h3>
                  {assessment.signals.map((signal) => (
                    <details key={signal.id} className="disclosure">
                      <summary>
                        <span>
                          <span
                            className={signal.severity === 'critical' ? 'chip chip-bad' : 'chip chip-warn'}
                          >
                            {signal.severity === 'critical'
                              ? t(language, 'High priority', 'गंभीर')
                              : t(language, 'Caution', 'सावधानी')}
                          </span>
                          {pick(language, signal.title)}
                        </span>
                      </summary>
                      <p className="body-copy">{pick(language, signal.detail)}</p>
                    </details>
                  ))}
                </section>
              )}
              <div className="assist-report">
                <p className="help">
                  {t(
                    language,
                    'Review before sharing. The brief includes your selected actions and website names. It omits the original message and link paths.',
                    'साझा करने से पहले जाँचें। सार में आपकी चुनी घटनाएँ और वेबसाइट के नाम हैं। मूल संदेश और लिंक के आगे के हिस्से हटा दिए गए हैं।',
                  )}
                </p>
                <CopyAction
                  language={language}
                  text={brief}
                  label={t(language, 'Copy report-ready safety brief', 'शिकायत के लिए सुरक्षा सार कॉपी करें')}
                  fallbackLabel={t(language, 'Safety brief', 'सुरक्षा सार')}
                />
              </div>
            </>
          )}
          <a
            href={CERT_IN_ECHALLAN_ADVISORY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="assist-source"
          >
            {t(language, 'CERT-In guidance on fake challan apps', 'नकली चालान ऐप पर CERT-In की सलाह')}
            <Icon name="external" size={17} />
          </a>
        </section>
      </div>
    </div>
  );
}
