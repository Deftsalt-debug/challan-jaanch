'use client';

import { useState } from 'react';
import { type Language, pick, t } from '../lib/i18n';
import {
  paymentChecklist,
  paymentFraudWarning,
  paymentIssues,
  paymentPlan,
  paymentPortals,
  paymentSourcesFor,
  type PaymentIssue,
  type PaymentPortal,
} from '../lib/payment-help';
import { CopyAction } from './CopyAction';
import { Icon } from './Icon';

interface PaymentHelpProps {
  language: Language;
  onBack: () => void;
  onScam: () => void;
  onMask: () => void;
}

export function PaymentHelp({ language, onBack, onScam, onMask }: PaymentHelpProps) {
  const [portal, setPortal] = useState<PaymentPortal>('other');
  const [issue, setIssue] = useState<PaymentIssue>('debited');
  const plan = paymentPlan(portal, issue, language);
  const host = new URL(plan.destination.url).hostname;

  return (
    <div className="frame workspace assist-tool">
      <header className="page-heading">
        <div className="assist-title">
          <h1>{t(language, 'Payment help', 'भुगतान सहायता')}</h1>
          <button type="button" className="text-button" onClick={onBack}>
            <Icon name="prev" size={17} />
            {t(language, 'Back', 'वापस')}
          </button>
        </div>
        <p className="lede">
          {t(
            language,
            'Find a receipt or follow up on a debit. No account or transaction numbers needed here.',
            'रसीद ढूँढें या कटे पैसे की स्थिति जाँचें। यहाँ खाता या लेन-देन नंबर भरने की ज़रूरत नहीं है।',
          )}
        </p>
      </header>

      <div className="assist-layout">
        <section className="assist-fields" aria-label={t(language, 'Your payment', 'आपका भुगतान')}>
          <div>
            <label className="field-label" htmlFor="payment-portal">
              {t(language, 'Where did you pay?', 'आपने कहाँ भुगतान किया?')}
            </label>
            <select
              className="select"
              id="payment-portal"
              value={portal}
              onChange={(event) => setPortal(event.target.value as PaymentPortal)}
            >
              {paymentPortals.map(({ id, label }) => (
                <option key={id} value={id}>
                  {pick(language, label)}
                </option>
              ))}
            </select>
            {(portal === 'national' || portal === 'nextgen') && (
              <p className="help mt-2">
                {t(language, 'Check your browser history or receipt for ', 'ब्राउज़र के इतिहास या रसीद में देखें ')}
                <bdi>{portal === 'national' ? 'echallan.parivahan.gov.in' : 'echallan.parivahan.nic.in'}</bdi>
              </p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="payment-issue">
              {t(language, 'What do you see now?', 'अभी क्या दिख रहा है?')}
            </label>
            <select
              className="select"
              id="payment-issue"
              value={issue}
              onChange={(event) => setIssue(event.target.value as PaymentIssue)}
            >
              {paymentIssues.map(({ id, label }) => (
                <option key={id} value={id}>
                  {pick(language, label)}
                </option>
              ))}
            </select>
          </div>
          <div className="assist-warning">
            <Icon name="warn" size={21} />
            <div>
              <p>{pick(language, paymentFraudWarning)}</p>
              <button className="text-button" type="button" onClick={onScam}>
                {t(language, 'Get help with a suspected scam', 'ठगी का शक है तो ये क़दम उठाएँ')}
                <Icon name="next" size={16} />
              </button>
            </div>
          </div>
        </section>

        <section className="assist-answer" aria-labelledby="payment-next">
          <div className="assist-banner" aria-live="polite" aria-atomic="true">
            <p className="assist-kind">
              <Icon name="receipt" size={20} />
              {t(language, 'Your next steps', 'आपके अगले क़दम')}
            </p>
            <h2 className="h2" id="payment-next">
              {pick(language, plan.title)}
            </h2>
            <p className="help">{host}</p>
          </div>
          <ol className="assist-steps">
            {plan.steps.map((step) => (
              <li key={step.en}>{pick(language, step)}</li>
            ))}
          </ol>
          <div className="assist-controls">
            <a className="btn primary" href={plan.destination.url} target="_blank" rel="noopener noreferrer">
              {pick(language, plan.destination.label)}
              <Icon name="external" size={17} />
            </a>
            <CopyAction
              language={language}
              text={paymentChecklist(portal, issue, language)}
              label={t(language, 'Copy follow-up checklist', 'पूछताछ सूची कॉपी करें')}
              fallbackLabel={t(language, 'Payment follow-up checklist', 'भुगतान पूछताछ सूची')}
            />
          </div>
          <details className="disclosure">
            <summary>{t(language, 'What to keep for support', 'सहायता के लिए क्या रखें')}</summary>
            <ul className="assist-records">
              {plan.records.map((record) => (
                <li key={record.en}>{pick(language, record)}</li>
              ))}
            </ul>
            <p className="help">
              {t(
                language,
                'Keep these records private. Never share an OTP, PIN, password or full bank account number.',
                'ये रिकॉर्ड निजी रखें। OTP, PIN, पासवर्ड या बैंक का पूरा खाता नंबर कभी साझा न करें।',
              )}
            </p>
            <button type="button" className="text-button" onClick={onMask}>
              <Icon name="mask" size={18} />
              {t(language, 'Hide details on a screenshot', 'स्क्रीनशॉट पर जानकारी छिपाएँ')}
            </button>
          </details>
          <details className="disclosure">
            <summary>{t(language, 'Payment services and guidance', 'भुगतान सेवाएँ और मार्गदर्शन')}</summary>
            <div className="assist-sources">
              {paymentSourcesFor(language).map((source) => (
                <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
                  {pick(language, source.label)}
                  <Icon name="external" size={17} />
                </a>
              ))}
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
