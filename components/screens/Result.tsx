'use client';

import { type DemoCase, type Assessment, canMakePacket, vehicleFamilyLabel } from '../../lib/cases';
import { type Language, t, pick } from '../../lib/i18n';
import { Icon } from '../Icon';
import { Plates } from '../EvidenceWorkbench';
import { DateSummary } from '../DateTool';
import { NextSteps } from '../NextSteps';

interface ResultScreenProps {
  language: Language;
  caseFile: DemoCase;
  assessment: Assessment;
  onReview: (factKey?: string) => void;
  onStartCase: (id: string) => void;
  onPacket: () => void;
  onDates: () => void;
  onPayment: () => void;
}

function ResultReadings({
  language,
  caseFile,
  onReview,
}: Pick<ResultScreenProps, 'language' | 'caseFile' | 'onReview'>) {
  const duplicate = caseFile.kind === 'duplicate-event';
  const hasClearPlates =
    !duplicate &&
    caseFile.facts
      .filter((row) => row.key.endsWith('Plate'))
      .every((row) => row.value && row.clarity === 'clear');
  const entries = caseFile.facts.filter(
    (row) => row.decisive && (!hasClearPlates || !row.key.endsWith('Plate')),
  );
  return (
    <section className="summary-intro readings">
      <h2 className="h2">{t(language, 'What you checked', 'आपने क्या जाँचा')}</h2>
      {hasClearPlates && <Plates caseFile={caseFile} language={language} />}
      <dl className="reading-list">
        {entries.map((row) => (
          <div key={row.key}>
            <dt>{pick(language, row.label)}</dt>
            <dd>
              {row.clarity !== 'clear' || !row.value ? (
                t(language, 'Unclear', 'अस्पष्ट')
              ) : row.key.endsWith('Family') ? (
                vehicleFamilyLabel(row.value, language)
              ) : (
                <bdi>{row.value}</bdi>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {caseFile.kind !== 'ambiguous-photo' && (
        <button className="text-button" onClick={() => onReview()}>
          <Icon name="edit" size={17} />
          {t(language, 'Edit confirmed facts', 'पुष्ट जानकारी बदलें')}
        </button>
      )}
    </section>
  );
}

function Checks({ language, assessment }: Pick<ResultScreenProps, 'language' | 'assessment'>) {
  const labels = {
    resolved: t(language, 'Checked', 'जाँचा गया'),
    unresolved: t(language, 'Open question', 'सवाल बाकी है'),
    'not-applicable': t(language, 'Not used', 'इस्तेमाल नहीं किया'),
  };
  if (!assessment.counterChecks.length) return null;
  return (
    <details className="checks">
      <summary>{t(language, 'How we compared the records', 'रिकॉर्ड की तुलना कैसे हुई')}</summary>
      <dl>
        {assessment.counterChecks.map((item) => (
          <div key={item.label.en}>
            <dt>
              <strong>{pick(language, item.label)}</strong>
              <span className="check-kind" data-result={item.result}>
                {labels[item.result]}
              </span>
            </dt>
            <dd className="body-copy">{pick(language, item.explanation)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function ResultScreen(props: ResultScreenProps) {
  const { language, caseFile, assessment, onPacket, onReview, onStartCase, onDates, onPayment } = props;
  const supported = canMakePacket(assessment);
  const unclear = assessment.outcome === 'unable';
  const demo = caseFile.synthetic;
  const sample = caseFile.kind === 'ambiguous-photo' ? 'wrong-vehicle' : 'ambiguous-photo';
  const duplicate = caseFile.kind === 'duplicate-event';
  const heading = unclear
    ? t(language, 'Unable to assess', 'आकलन संभव नहीं')
    : supported && !duplicate
      ? t(language, 'Difference found', 'अंतर मिला')
      : pick(language, assessment.eyebrow);
  return (
    <div className="frame workspace result-page result-layout">
      <header className="page-heading">
        <div className="result-status">
          {demo && <span>{t(language, 'Fictional case', 'काल्पनिक उदाहरण')}</span>}
          <strong data-result={assessment.outcome}>{heading}</strong>
        </div>
        <h1>{pick(language, assessment.headline)}</h1>
        <p className="lede">{pick(language, assessment.explanation)}</p>
        <div className="actions">
          {supported ? (
            <>
              <button className="btn primary" onClick={onPacket}>
                {t(language, 'Build the packet', 'पैकेट बनाएँ')}
                <Icon name="next" size={18} />
              </button>
              <span className="help">
                {t(language, 'Preview only. Nothing is filed.', 'सिर्फ़ मसौदा बनेगा। कुछ जमा नहीं होता।')}
              </span>
            </>
          ) : (
            <button className="btn primary" onClick={() => onReview()}>
              {t(language, 'Review the entries', 'भरे हुए विवरण जाँचें')}
              <Icon name="next" size={18} />
            </button>
          )}
        </div>
      </header>
      <ResultReadings {...props} />
      <div className="primary-pane">
        {supported && (
          <section className="findings">
            <h2 className="h2">{t(language, 'What the records show', 'रिकॉर्ड में क्या दिखता है')}</h2>
            {assessment.findings.map((f) => (
              <article key={f.id}>
                <h3 className="h3">{pick(language, f.title)}</h3>
                <p className="body-copy">{pick(language, f.neutralClaim)}</p>
                {f.limitations.map((item) => (
                  <p key={item.en} className="help">
                    {pick(language, item)}
                  </p>
                ))}
                <details className="source-links">
                  <summary>{t(language, 'Check the source entries', 'स्रोत की जानकारी जाँचें')}</summary>
                  {f.anchors.map((key) => {
                    const row = caseFile.facts.find((item) => item.key === key);
                    return (
                      row && (
                        <button key={key} className="text-button" onClick={() => onReview(key)}>
                          {pick(language, row.label)}
                          <Icon name="edit" size={16} />
                        </button>
                      )
                    );
                  })}
                </details>
              </article>
            ))}
          </section>
        )}
        {!supported && (
          <section className="callout callout-warn">
            <h2 className="h3">{t(language, 'What to check next', 'अब क्या जाँचें')}</h2>
            {assessment.nextBestEvidence && (
              <p className="mt-2">{pick(language, assessment.nextBestEvidence)}</p>
            )}
            <p className="mt-2">
              {caseFile.kind === 'ambiguous-photo'
                ? t(
                    language,
                    'This example keeps the photo unclear. Confirming that it is hard to read cannot unlock a packet.',
                    'इस उदाहरण में फ़ोटो धुंधली ही रहेगी। उसके अस्पष्ट होने की पुष्टि करने से पैकेट नहीं बनेगा।',
                  )
                : duplicate
                  ? t(
                      language,
                      'A packet needs different notice numbers and matching capture details.',
                      'पैकेट के लिए अलग चालान नंबर और एक जैसे कैप्चर विवरण ज़रूरी हैं।',
                    )
                  : t(
                      language,
                      'A packet needs a clear difference in the plate readings or vehicle types.',
                      'पैकेट के लिए नंबर या वाहन के प्रकार में साफ़ अंतर होना ज़रूरी है।',
                    )}
            </p>
          </section>
        )}
        <Checks language={language} assessment={assessment} />
        {demo && (
          <button className="text-button" onClick={() => onStartCase(sample)}>
            <Icon name="play" size={15} />
            {sample === 'ambiguous-photo'
              ? t(language, 'Try a case with an unclear photo', 'अस्पष्ट फ़ोटो का उदाहरण देखें')
              : t(language, 'Try a clear vehicle mismatch', 'साफ़ बेमेल का उदाहरण देखें')}
          </button>
        )}
      </div>
      <div className="results-side">
        <section className="date-result">
          <h2 className="h2">{t(language, 'Dates to check', 'जाँचने की तारीख़ें')}</h2>
          <DateSummary
            language={language}
            issueDate={caseFile.issueDate}
            duplicate={caseFile.kind === 'duplicate-event'}
          />
          <button className="text-button" onClick={onDates}>
            <Icon name="date" size={18} />
            {t(language, 'Choose a follow-up date', 'आगे की जाँच की तारीख़ चुनें')}
          </button>
        </section>
        <NextSteps
          language={language}
          issueDate={caseFile.issueDate}
          outcome={assessment.outcome}
          onPayment={onPayment}
        />
      </div>
    </div>
  );
}
