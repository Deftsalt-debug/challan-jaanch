'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  VEHICLE_FAMILIES,
  canConfirm,
  factLimit,
  factProblem,
  formatEvent,
  hasNoticeDetails,
  indiaDate,
  invalidNoticeDate,
  noticeProblem,
  parseEvent,
  vehicleFamilyLabel,
  type CaseFact,
  type DemoCase,
  type EventFields,
} from '../../lib/cases';
import { pick, t, type Language } from '../../lib/i18n';
import type { TransmissionState, UploadedFiles } from '../../lib/uploads';
import { EvidenceWorkbench, Plates } from '../EvidenceWorkbench';
import { TransferNotice } from '../TransferNotice';
import { Icon } from '../Icon';
import { DialogHeader, Modal } from '../Modal';

interface ReviewScreenProps {
  caseFile: DemoCase;
  language: Language;
  confirmed: Set<string>;
  selectedKey?: string;
  notice: string;
  files: UploadedFiles;
  transmission: TransmissionState;
  onChange: (key: string, value: string) => void;
  onClarity: (key: string, clear: boolean) => void;
  onConfirm: (key: string) => void;
  onDetail: (field: 'challanNumber' | 'issueDate', value: string) => void;
  onCompare: () => void;
}

function focusEntry(key: string) {
  const field = document.getElementById('fact-' + key);
  if (!field) return;
  field.closest('details')?.setAttribute('open', '');
  field.focus({ preventScroll: true });
  (field.closest('.fact, .notice-box') ?? field).scrollIntoView({ block: 'center' });
}

function CaptureFields({
  fact,
  language,
  description,
  onChange,
}: {
  fact: CaseFact;
  language: Language;
  description?: string;
  onChange: (value: string) => void;
}) {
  const values = parseEvent(fact.value);
  const change = (field: keyof EventFields, value: string) =>
    onChange(formatEvent({ ...values, [field]: value }));
  const ids = 'fact-' + fact.key;
  const fields = [
    ['date', t(language, 'Date of capture', 'घटना की तारीख़')],
    ['time', t(language, 'Time (24-hour)', 'समय (24 घंटे)')],
    ['camera', t(language, 'Camera or location code', 'कैमरा या स्थान कोड')],
    ['amount', t(language, 'Amount (₹)', 'राशि (₹)')],
  ] as const;
  return (
    <div className="event-fields" role="group" aria-labelledby={ids + '-label'}>
      {fields.map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            id={key === 'date' ? ids : ids + '-' + key}
            aria-describedby={[ids + '-label', description].filter(Boolean).join(' ')}
            type={key === 'date' ? 'date' : 'text'}
            max={key === 'date' ? indiaDate() : undefined}
            inputMode={key === 'amount' ? 'decimal' : undefined}
            className="field"
            value={values[key]}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={key === 'time' ? '18:07:04' : undefined}
            onChange={(e) => change(key, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

function FactRow({ fact, review }: { fact: CaseFact; review: ReviewScreenProps }) {
  const { language, caseFile, confirmed, onChange, onClarity, onConfirm } = review;
  const { key, value, clarity } = fact;
  const id = 'fact-' + key;
  const problem = factProblem(fact);
  const accepted = canConfirm(fact) && confirmed.has(key);
  const illustrative = caseFile.synthetic && clarity === 'unclear';
  const event = key.startsWith('event');
  const family = key.endsWith('Family');
  const update = (next: string) => onChange(key, next);
  const showError = clarity !== 'unreviewed' || value.length > factLimit(key) ? problem : null;
  const hasHint = !caseFile.synthetic || clarity === 'unclear';
  const description =
    [showError && id + '-error', hasHint && id + '-hint'].filter(Boolean).join(' ') || undefined;
  const actionContext = [id + '-label', showError && id + '-error'].filter(Boolean).join(' ');
  return (
    <article className="fact" aria-labelledby={id + '-label'}>
      <div className="fact-name">
        <h2 id={id + '-label'}>
          {event || illustrative ? (
            pick(language, fact.label)
          ) : (
            <label htmlFor={id}>{pick(language, fact.label)}</label>
          )}
        </h2>
        {accepted && (
          <span className="confirmed">
            <Icon name="check" size={17} />
            {t(language, 'Checked', 'पुष्ट')}
          </span>
        )}
      </div>
      {hasHint && (
        <p className="help" id={id + '-hint'}>
          {pick(language, fact.help)}
        </p>
      )}
      <div className="entry">
        {illustrative ? (
          <div id={id} tabIndex={-1} className="uncertain-reading">
            <span>{family ? vehicleFamilyLabel(value, language) : value}</span>
            {fact.alternatives?.map((item) => (
              <span key={item.value}>
                {' '}
                {t(language, 'or', 'या')} {item.value}
              </span>
            ))}
          </div>
        ) : event ? (
          <CaptureFields fact={fact} language={language} description={description} onChange={update} />
        ) : family ? (
          <select
            id={id}
            className="select"
            aria-describedby={description}
            value={value}
            onChange={(e) => update(e.target.value)}
          >
            {VEHICLE_FAMILIES.map((item) => (
              <option key={item} value={item}>
                {vehicleFamilyLabel(item, language)}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            id={id}
            dir="ltr"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="characters"
            className="field mono"
            aria-invalid={!!showError}
            aria-describedby={description}
            value={value}
            onChange={(e) => update(e.target.value)}
          />
        )}
        {showError && (
          <p className="field-error" role="status" id={id + '-error'}>
            {pick(language, showError)}
          </p>
        )}
        {!caseFile.synthetic && (
          <div
            role="group"
            aria-label={t(language, 'Can you read the source?', 'क्या स्रोत पढ़ सकते हैं?')}
            className="clarity"
          >
            <button
              aria-describedby={actionContext}
              aria-pressed={clarity === 'clear'}
              onClick={() => onClarity(key, true)}
            >
              {t(language, 'Yes, clear', 'हाँ, साफ़ है')}
            </button>
            <button
              aria-describedby={actionContext}
              aria-pressed={clarity === 'unclear'}
              onClick={() => onClarity(key, false)}
            >
              {t(language, 'Unclear or missing', 'अस्पष्ट या नहीं मिला')}
            </button>
          </div>
        )}
        <button
          aria-describedby={actionContext}
          disabled={!canConfirm(fact)}
          className={accepted ? 'text-button confirm' : 'btn secondary confirm'}
          onClick={() => onConfirm(key)}
        >
          {accepted
            ? t(language, 'Undo confirmation', 'पुष्टि हटाएँ')
            : clarity !== 'unclear'
              ? t(language, 'Confirm this value', 'मान पुष्ट करें')
              : t(language, 'Confirm as unclear', 'अस्पष्ट के रूप में पुष्टि करें')}
        </button>
      </div>
    </article>
  );
}

function NoticeDetails({ caseFile, language, confirmed, onConfirm, onDetail }: ReviewScreenProps) {
  const two = caseFile.kind === 'duplicate-event';
  const issue = noticeProblem(caseFile);
  const invalidDate = invalidNoticeDate(caseFile);
  const needsCheck = hasNoticeDetails(caseFile);
  return (
    <details className="disclosure notice-box" open={needsCheck || undefined}>
      <summary>
        {two
          ? t(language, 'First notice issue date (optional)', 'पहला चालान जारी होने की तारीख़ (वैकल्पिक)')
          : t(language, 'Notice number and issue date (optional)', 'चालान नंबर और जारी तारीख़ (वैकल्पिक)')}
      </summary>
      <p className="help" id="notice-hint">
        {two
          ? t(
              language,
              'Only use the issue date on the first notice. Leave it blank if you can’t confirm it.',
              'सिर्फ़ पहले चालान पर लिखी जारी तारीख़ भरें। पुष्टि नहीं कर सकते तो ख़ाली छोड़ें।',
            )
          : t(
              language,
              'Leave either field blank to exclude it. Confirm any details you keep.',
              'जो जानकारी नहीं देनी, उसे ख़ाली छोड़ें। भरे हुए विवरण पुष्ट करें।',
            )}
      </p>
      <div className="event-fields mt-3">
        {!two && (
          <label>
            {t(language, 'Challan number', 'चालान नंबर')}
            <input
              className="field"
              id="notice-number"
              aria-describedby={issue ? 'notice-error notice-hint' : 'notice-hint'}
              aria-invalid={!!issue && !invalidDate}
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              value={caseFile.challanNumber}
              onChange={(e) => onDetail('challanNumber', e.target.value)}
            />
          </label>
        )}
        <label>
          {two
            ? t(language, 'First notice issue date', 'पहला चालान जारी होने की तारीख़')
            : t(language, 'Issue date', 'जारी तारीख़')}
          <input
            type="date"
            max={indiaDate()}
            id="notice-date"
            autoComplete="off"
            aria-describedby={issue ? 'notice-error notice-hint' : 'notice-hint'}
            aria-invalid={invalidDate}
            className="field"
            value={caseFile.issueDate}
            onChange={(e) => onDetail('issueDate', e.target.value)}
          />
        </label>
      </div>
      {issue && (
        <p role="status" id="notice-error" className="field-error">
          {pick(language, issue)}
        </p>
      )}
      {needsCheck && (
        <button
          id="fact-notice"
          className="btn secondary mt-4"
          disabled={!!issue}
          onClick={() => onConfirm('notice')}
        >
          {confirmed.has('notice')
            ? t(language, 'Undo notice confirmation', 'चालान की पुष्टि हटाएँ')
            : t(language, 'Confirm notice details', 'चालान विवरण पुष्ट करें')}
        </button>
      )}
    </details>
  );
}

type ChecklistItem = { key: string; name: string; unclear?: boolean };

function ReviewIndex({
  language,
  fields,
  unchecked,
  onChoose,
}: {
  language: Language;
  fields: ChecklistItem[];
  unchecked: string[];
  onChoose: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const destination = useRef<string | null>(null);
  // Let the native dialog release focus before moving to an explicit selection.
  // Cancel just restores the trigger. Never move on ordinary typing or renders.
  useEffect(() => {
    if (open || !destination.current) return;
    const key = destination.current;
    destination.current = null;
    onChoose(key);
  }, [open, onChoose]);
  const close = () => setOpen(false);
  const count = fields.length - unchecked.length + '/' + fields.length;
  const title = t(language, 'Review checklist', 'जाँच सूची');
  const summary = count + ' ' + t(language, 'confirmed', 'पुष्ट');
  return (
    <>
      <button
        className="review-index"
        type="button"
        aria-haspopup="dialog"
        aria-label={title + ', ' + summary}
        onClick={(event) => {
          // A pointer activation in WebKit does not necessarily focus a button.
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <span role="status">{summary}</span>
        <Icon name="down" size={17} />
      </button>
      {open && (
        <Modal open placement="sheet" labelledBy="review-index-title" onClose={close}>
          <div
            onKeyDown={(event) => {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
              const buttons = [...event.currentTarget.querySelectorAll('button')];
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const last = buttons.length - 1;
              if (index < 0) return;
              const next: Record<string, number> = {
                ArrowDown: index === last ? 0 : index + 1,
                ArrowUp: index === 0 ? last : index - 1,
                Home: 1,
                End: last,
              };
              if (!Object.hasOwn(next, event.key)) return;
              event.preventDefault();
              buttons[next[event.key]].focus();
            }}
          >
            <DialogHeader
              title={title}
              id="review-index-title"
              closeLabel={t(language, 'Close', 'बंद करें')}
              onClose={close}
            />
            <div className="dialog-body review-links">
              <p className="help">
                {t(
                  language,
                  'Choose a field to check or edit it.',
                  'कोई भी जानकारी जाँचने या बदलने के लिए उसे चुनें।',
                )}
              </p>
              <ol>
                {fields.map(({ key, name, unclear }, index) => {
                  const checked = !unchecked.includes(key);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => {
                          destination.current = key;
                          close();
                        }}
                      >
                        <span aria-hidden="true" className="review-mark">
                          {checked ? <Icon name="check" /> : index + 1}
                        </span>
                        <span>
                          {name}
                          <small>
                            {!checked
                              ? t(language, 'To check', 'जाँच बाकी है')
                              : unclear
                                ? t(language, 'Confirmed as unclear', 'अस्पष्ट के रूप में पुष्ट')
                                : t(language, 'Checked', 'पुष्ट')}
                          </small>
                        </span>
                        <Icon name="next" size={17} />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

export function ReviewScreen(props: ReviewScreenProps) {
  const { caseFile, language, confirmed, notice, files, transmission, selectedKey, onCompare } = props;
  const required = caseFile.facts.filter((f) => f.decisive);
  const unchecked = required.filter((f) => !confirmed.has(f.key) || !canConfirm(f)).map((f) => f.key);
  const fields: ChecklistItem[] = required.map((f) => ({
    key: f.key,
    name: pick(language, f.label),
    unclear: f.clarity === 'unclear',
  }));
  if (hasNoticeDetails(caseFile))
    fields.push({
      key: 'notice',
      name:
        caseFile.kind === 'duplicate-event'
          ? t(language, 'First notice issue date', 'पहला चालान जारी होने की तारीख़')
          : t(language, 'Notice details', 'चालान विवरण'),
    });
  if (hasNoticeDetails(caseFile) && (!confirmed.has('notice') || noticeProblem(caseFile)))
    unchecked.push('notice');
  // A direct source link focuses once before paint. Ordinary Back navigation must never
  // take focus from a new edit to restore a previously visited field.
  useLayoutEffect(() => {
    if (selectedKey) focusEntry(selectedKey);
  }, [selectedKey]);
  const two = caseFile.kind === 'duplicate-event';
  // The checklist is for editing. Next can go straight to confirming valid details.
  const jump = (key: string, intent: 'edit' | 'next' = 'edit') => {
    if (key === 'notice' && (intent === 'edit' || noticeProblem(caseFile))) {
      const useDate = two || invalidNoticeDate(caseFile) || !caseFile.challanNumber.trim();
      const target = document.getElementById(useDate ? 'notice-date' : 'notice-number');
      target?.closest('details')?.setAttribute('open', '');
      target?.focus();
      return;
    }
    focusEntry(key);
  };
  return (
    <div className="frame workspace review-page">
      <header className="page-heading">
        {caseFile.synthetic && (
          <p className="status-text">{t(language, 'Fictional case', 'काल्पनिक उदाहरण')}</p>
        )}
        <h1>{t(language, 'Check each value', 'हर मान जाँचें')}</h1>
        <p className="lede">
          {caseFile.synthetic
            ? t(
                language,
                'Compare the entries with the sample sources. Editing a value clears its confirmation.',
                'भरे हुए विवरण उदाहरण के स्रोतों से मिलाएँ। मान बदलने पर उसकी पुष्टि हट जाती है।',
              )
            : t(
                language,
                'Check each entry against the original. If you can’t read it, mark it unclear and confirm.',
                'हर प्रविष्टि मूल रिकॉर्ड से मिलाएँ। पढ़ न सकें तो अस्पष्ट चुनकर पुष्टि करें।',
              )}
        </p>
      </header>
      {notice && !caseFile.synthetic && (Object.values(files).some(Boolean) || transmission !== 'none') && (
        <div className="stack review-notice">
          <p className="help">{notice}</p>
          {caseFile.entryMethod === 'manual' && <TransferNotice language={language} state={transmission} />}
        </div>
      )}
      <div className="review-grid">
        <div className="source-area">
          <div className="summary-intro">
            <h2 className="h2">
              {two
                ? t(language, 'Notice sources', 'चालान के स्रोत')
                : t(language, 'Plate comparison', 'नंबरों की तुलना')}
            </h2>
            {!two && <Plates language={language} caseFile={caseFile} />}
            <p className="help">
              {two
                ? t(
                    language,
                    'Check the image ID separately from the camera code.',
                    'फ़ोटो आईडी और कैमरा कोड अलग-अलग जाँचें।',
                  )
                : t(
                    language,
                    'These are your entries. A highlighted difference alone does not establish a finding.',
                    'ये आपकी प्रविष्टियाँ हैं। सिर्फ़ उभरा हुआ अंतर निष्कर्ष के लिए पर्याप्त नहीं है।',
                  )}
            </p>
          </div>
          <EvidenceWorkbench
            caseFile={caseFile}
            language={language}
            files={files}
            confirmed={confirmed}
            onEdit={focusEntry}
          />
        </div>
        <section className="entries" aria-label={t(language, 'Record entries', 'रिकॉर्ड की प्रविष्टियाँ')}>
          {!caseFile.synthetic && <NoticeDetails {...props} />}
          {required.map((fact) => (
            <FactRow key={fact.key} fact={fact} review={props} />
          ))}
        </section>
        <div className="compare-bar">
          <ReviewIndex language={language} fields={fields} unchecked={unchecked} onChoose={jump} />
          <button
            className="btn primary"
            onClick={unchecked.length ? () => jump(unchecked[0], 'next') : onCompare}
          >
            {unchecked.length
              ? t(language, 'Next unchecked field', 'अगला अपुष्ट मान')
              : t(language, 'Run the comparison', 'तुलना चलाएँ')}
          </button>
        </div>
      </div>
    </div>
  );
}
