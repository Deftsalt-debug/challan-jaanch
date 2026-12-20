'use client';

import { useEffect, useId, useState } from 'react';
import {
  RULE_167_EFFECTIVE_FROM,
  RULE_167_WINDOW_DAYS,
  addCalendarDays,
  formatDate,
  indiaDate,
} from '../lib/notice-dates';
import { canExportFollowUp, estimateFor, followUpCalendar, followUpTitle } from '../lib/calendar';
import { t, type Language } from '../lib/i18n';
import { Icon } from './Icon';
import { DialogHeader, Modal } from './Modal';
import '../app/date-tool.css';

interface SummaryProps {
  language: Language;
  issueDate: string;
  duplicate: boolean;
}

interface DateToolProps {
  language: Language;
  onClose: () => void;
  issueDate?: string;
  duplicate?: boolean;
}

/** Refresh an open result at Indian midnight and when the tab regains focus. */
function useCivilTime() {
  const [now, setNow] = useState(() => new Date());
  const day = indiaDate(now);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const midnight = Date.parse(addCalendarDays(day, 1) + 'T00:00:00+05:30');
    const timer = window.setTimeout(refresh, Math.max(1, midnight - Date.now() + 10));
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [day]);
  return now;
}

type Estimate = ReturnType<typeof estimateFor>;

function estimateLabel(estimate: Estimate, language: Language) {
  switch (estimate.status) {
    case 'missing':
      return t(language, 'Use the issue date printed on the notice.', 'चालान पर छपी जारी तारीख़ भरें।');
    case 'invalid':
      return t(language, 'Check the day, month and year.', 'दिन, महीना और साल जाँचें।');
    case 'earlier': {
      const start = formatDate(RULE_167_EFFECTIVE_FROM, language);
      return t(
        language,
        `This estimate covers notices issued from ${start}.`,
        `यह अनुमान ${start} या उसके बाद जारी चालानों के लिए है।`,
      );
    }
    case 'future':
      return t(
        language,
        'The issue date is in the future. Check the notice.',
        'जारी तारीख़ भविष्य की है। चालान फिर से जाँचें।',
      );
    case 'passed':
      return t(language, 'Estimated date has passed', 'अनुमानित तारीख़ बीत चुकी है');
    case 'today':
      return t(language, 'Estimated date is today', 'अनुमानित तारीख़ आज है');
    case 'open':
      return t(
        language,
        estimate.daysLeft === 1 ? 'In 1 day' : `In ${estimate.daysLeft} days`,
        `${estimate.daysLeft} दिन बाद`,
      );
  }
}

function EstimatePanel({
  language,
  issueDate,
  duplicate,
  estimate,
  statusId,
}: SummaryProps & {
  estimate: Estimate;
  statusId?: string;
}) {
  const heading = useId();
  const days = RULE_167_WINDOW_DAYS;
  const issued = formatDate(issueDate, language);
  return (
    <section className="date-estimate" aria-labelledby={heading}>
      <div className="date-estimate-readout" data-status={estimate.status}>
        <h3 className="h3" id={heading}>
          <Icon name="date" size={21} />
          {t(language, 'Rule 167 estimate', 'नियम 167 का अनुमान')}
        </h3>
        <div id={statusId} role="status" aria-atomic="true">
          {'date' in estimate ? (
            <>
              <div className="date-estimate-line">
                <time dateTime={estimate.date}>{formatDate(estimate.date, language)}</time>
                <span>{estimateLabel(estimate, language)}</span>
              </div>
              <p className="help">
                {t(
                  language,
                  `${days} calendar days after issue on ${issued}.`,
                  `${issued} को जारी चालान की तारीख़ से ${days} कैलेंडर दिन बाद।`,
                )}
              </p>
            </>
          ) : (
            <p className="date-estimate-message">
              {estimate.status !== 'missing' && (
                <strong>{t(language, 'No estimate. ', 'अनुमान उपलब्ध नहीं है। ')}</strong>
              )}
              {estimateLabel(estimate, language)}
            </p>
          )}
        </div>
        {duplicate && (
          <p className="date-first-only">
            {t(
              language,
              'First notice only. Check the other notice separately.',
              'यह सिर्फ़ पहले चालान के लिए है। दूसरे चालान की तारीख़ अलग से जाँचें।',
            )}
          </p>
        )}
      </div>
      <p className="date-estimate-caution">
        {t(
          language,
          'Confirm the actual deadline and your state’s procedure with the issuer or court. Check any later orders.',
          'सही समय-सीमा और राज्य की प्रक्रिया की पुष्टि जारी करने वाले विभाग या अदालत से करें। बाद के आदेश भी जाँचें।',
        )}
      </p>
      <details className="date-explanation">
        <summary>{t(language, 'How the estimate works', 'अनुमान कैसे लगाया जाता है')}</summary>
        <p className="body-copy">
          {t(
            language,
            `Rule 167 describes an initial ${days}-day period to pay or contest a notice with supporting records. This tool counts from issue in Indian time. It cannot determine case status or later deadlines.`,
            `नियम 167 में भुगतान करने या सबूत के साथ आपत्ति दर्ज करने के लिए शुरुआत में ${days} दिन की अवधि दी गई है। यह गणना भारतीय समय के अनुसार चालान जारी होने से होती है। इससे मामले की स्थिति या बाद की समय-सीमा तय नहीं होती।`,
          )}
        </p>
        <div className="date-sources">
          <a
            href="https://egazette.gov.in/WriteReadData/2026/269493.pdf#page=5"
            rel="noreferrer"
            target="_blank"
          >
            {t(language, 'Gazette of India, Rule 167', 'भारत का राजपत्र, नियम 167')}{' '}
            <Icon name="external" size={17} />
          </a>
          <a
            href="https://sansad.in/getFile/annex/270/AU3764_TntZ75.pdf?source=pqars"
            rel="noreferrer"
            target="_blank"
          >
            {t(language, 'Ministry reply, 25 Mar 2026', 'मंत्रालय का उत्तर, 25 मार्च 2026')}{' '}
            <Icon name="external" size={17} />
          </a>
        </div>
      </details>
    </section>
  );
}

export function DateSummary(props: SummaryProps) {
  const now = useCivilTime();
  return <EstimatePanel {...props} estimate={estimateFor(props.issueDate, now)} />;
}

function downloadCalendar(date: string, language: Language) {
  const file = new Blob([followUpCalendar(date, language)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'follow-up.ics';
  link.hidden = true;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

export function DateTool({ language, onClose, issueDate, duplicate = false }: DateToolProps) {
  const now = useCivilTime();
  const today = indiaDate(now);
  const [issued, setIssued] = useState(issueDate ?? '');
  const [chosen, setChosen] = useState('');
  const [badIssue, setBadIssue] = useState(false);
  const [badChoice, setBadChoice] = useState(false);
  const [fileState, setFileState] = useState<'idle' | 'prepared' | 'failed'>('idle');
  const estimate: Estimate = badIssue ? { status: 'invalid' } : estimateFor(issued, now);
  const changedHere = issueDate !== undefined && issueDate !== issued;
  const ready = !badChoice && canExportFollowUp(chosen, now);
  const showError = badChoice || Boolean(chosen && !ready);
  const save = () => {
    if (!ready) return;
    try {
      downloadCalendar(chosen, language);
      setFileState('prepared');
    } catch {
      setFileState('failed');
    }
  };
  return (
    <Modal open onClose={onClose} labelledBy="date-title" placement="sheet">
      <div className="date-tool">
        <DialogHeader
          title={t(language, 'Check an issue date', 'जारी तारीख़ जाँचें')}
          id="date-title"
          onClose={onClose}
          closeLabel={t(language, 'Close date checker', 'तारीख़ की जाँच बंद करें')}
        />
        <div className="dialog-body">
          <label htmlFor="date-issue" className="field-label">
            {duplicate
              ? t(language, 'Issue date of the first notice', 'पहले चालान की जारी तारीख़')
              : t(language, 'Issue date', 'जारी तारीख़')}
          </label>
          <input
            type="date"
            id="date-issue"
            className="field"
            autoComplete="off"
            max={today}
            value={issued}
            aria-invalid={estimate.status === 'invalid' || estimate.status === 'future'}
            aria-describedby={changedHere ? 'date-case-note date-estimate-status' : 'date-estimate-status'}
            onChange={(event) => {
              setIssued(event.currentTarget.value);
              setBadIssue(event.currentTarget.validity.badInput);
            }}
            onBlur={(event) => setBadIssue(event.currentTarget.validity.badInput)}
          />
          {changedHere && (
            <p className="help mt-2" id="date-case-note">
              {t(
                language,
                'This change only updates the estimate here. Edit the date in review to update your case.',
                'इस बदलाव से सिर्फ़ यहाँ का अनुमान बदलता है। केस की तारीख़ बदलने के लिए जाँच वाले चरण में जाएँ।',
              )}
            </p>
          )}
          <EstimatePanel
            language={language}
            issueDate={issued}
            duplicate={duplicate}
            estimate={estimate}
            statusId="date-estimate-status"
          />

          <section className="date-follow-up" aria-labelledby="date-follow-up-heading">
            <h3 className="h3" id="date-follow-up-heading">
              {t(language, 'Plan your own follow-up', 'दोबारा जाँच की तारीख़ चुनें')}
            </h3>
            <p id="date-choice-help" className="help">
              {t(
                language,
                'Choose today or a later date in India. You can do this without an estimate.',
                'भारतीय समय के अनुसार आज या बाद की कोई तारीख़ चुनें। इसके लिए अनुमान ज़रूरी नहीं है।',
              )}
            </p>
            <div className="date-file-controls">
              <div>
                <label htmlFor="date-follow-up" className="field-label">
                  {t(language, 'Follow-up date', 'दोबारा जाँच की तारीख़')}
                </label>
                <input
                  id="date-follow-up"
                  type="date"
                  className="field"
                  autoComplete="off"
                  min={today}
                  max="9999-12-31"
                  value={chosen}
                  aria-invalid={showError}
                  aria-describedby="date-choice-help date-file-details date-file-status"
                  onChange={(event) => {
                    setChosen(event.currentTarget.value);
                    setBadChoice(event.currentTarget.validity.badInput);
                    setFileState('idle');
                  }}
                  onBlur={(event) => setBadChoice(event.currentTarget.validity.badInput)}
                />
              </div>
              <button type="button" className="btn primary" disabled={!ready} onClick={save}>
                <Icon name="download" />
                {t(language, 'Download calendar file (.ics)', 'कैलेंडर फ़ाइल डाउनलोड करें (.ics)')}
              </button>
            </div>
            <p id="date-file-details" className="help">
              {t(
                language,
                `One all-day event called “${followUpTitle(language)}”. The file contains no case details or alarms. You choose whether to import it.`,
                `“${followUpTitle(language)}” नाम से पूरे दिन की एक प्रविष्टि। फ़ाइल में केस का विवरण या अलार्म नहीं है। इसे कैलेंडर में जोड़ना आपकी मर्ज़ी है।`,
              )}
            </p>
            <p
              id="date-file-status"
              className={showError || fileState === 'failed' ? 'field-error' : 'status-text'}
              role="status"
              aria-atomic="true"
            >
              {showError
                ? t(
                    language,
                    `Choose a valid date from ${formatDate(today, language)} onwards.`,
                    `${formatDate(today, language)} या उसके बाद की सही तारीख़ चुनें।`,
                  )
                : fileState === 'failed'
                  ? t(
                      language,
                      'Could not prepare the file. Check the date and try again.',
                      'फ़ाइल नहीं बन सकी। तारीख़ जाँचकर फिर कोशिश करें।',
                    )
                  : fileState === 'prepared' &&
                    t(
                      language,
                      'File prepared. Open the download to add the event to your calendar.',
                      'फ़ाइल तैयार है। कैलेंडर में जोड़ने के लिए डाउनलोड की गई फ़ाइल खोलें।',
                    )}
            </p>
          </section>
        </div>
      </div>
    </Modal>
  );
}
