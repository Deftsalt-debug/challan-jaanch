'use client';

import { useState } from 'react';
import { cases, plateComparison, vehicleFamilyLabel, colourLabel, type DemoCase } from '../lib/cases';
import { pick, t, type Language } from '../lib/i18n';
import { selectedUploads, type UploadedFiles } from '../lib/uploads';
import { DateSummary } from './DateTool';
import { Icon } from './Icon';
import { DialogHeader, Modal } from './Modal';
import { Segmented } from './ui';
import { LocalPdf } from './LocalPdf';
import { LocalImage } from './LocalImage';

type WorkbenchProps = {
  caseFile: DemoCase;
  language: Language;
  files: UploadedFiles;
  confirmed: Set<string>;
  onEdit: (key: string) => void;
};

export function plateReadings(caseFile: DemoCase) {
  return plateComparison(caseFile);
}

export function Plates({ caseFile, language }: Pick<WorkbenchProps, 'language' | 'caseFile'>) {
  const { values, differences } = plateReadings(caseFile);
  const uncertain = ['recordPlate', 'photoPlate', 'rcPlate'].map(
    (key) => caseFile.facts.find((row) => row.key === key)?.clarity === 'unclear',
  );
  const labels =
    language === 'hi' ? ['चालान', 'फ़ोटो', 'वाहन रिकॉर्ड'] : ['Challan', 'Photo', 'Vehicle record'];
  return (
    <>
      <div className="plate-list">
        {values.map((value, i) => (
          <div key={i}>
            <span>{labels[i]}</span>
            {uncertain[i] ? (
              <strong className="chip chip-warn">{t(language, 'Unclear', 'अस्पष्ट')}</strong>
            ) : value ? (
              <span className="number-plate" role="img" dir="ltr" aria-label={value}>
                {Array.from(value).map((digit, j) =>
                  differences.includes(j) && values.every(Boolean) && !uncertain.includes(true) ? (
                    <mark key={j}>{digit}</mark>
                  ) : (
                    <span key={j}>{digit}</span>
                  ),
                )}
              </span>
            ) : (
              <span className="help">{t(language, 'Not entered', 'नहीं भरा')}</span>
            )}
          </div>
        ))}
      </div>
      {values.some((value, i) => !uncertain[i] && value.includes('·')) && (
        <p className="help mt-2">
          {t(
            language,
            'A dot shows where a leading zero could fit. Check the original numbers.',
            'बिंदु वहाँ दिखता है जहाँ शुरुआत में शून्य हो सकता है। मूल नंबर जाँचें।',
          )}
        </p>
      )}
    </>
  );
}

function PlateDetail({
  caseFile,
  language,
  onEdit,
}: Pick<WorkbenchProps, 'caseFile' | 'language' | 'onEdit'>) {
  const [selected, select] = useState<number>();
  const { values, length, differences } = plateReadings(caseFile);
  const index = selected !== undefined && selected < length ? selected : (differences[0] ?? 0);
  const missing = values.some((value) => value.length !== length);
  const labels =
    language === 'hi' ? ['चालान', 'फ़ोटो', 'वाहन रिकॉर्ड'] : ['Challan', 'Photo', 'Vehicle record'];
  const keys = ['recordPlate', 'photoPlate', 'rcPlate'];
  return (
    <div>
      <Plates caseFile={caseFile} language={language} />
      <p className="help mt-3">
        {t(
          language,
          'These are your entries. Spaces and hyphens are ignored. Highlighted characters differ.',
          'ये भरी गई प्रविष्टियाँ हैं। खाली जगह और हाइफ़न छोड़कर अंतर दिखाए गए हैं।',
        )}
      </p>
      {caseFile.facts.some((row) => row.key.endsWith('Plate') && row.clarity === 'unclear') ? (
        <p className="callout callout-warn mt-3">
          {t(
            language,
            'An unclear plate cannot be compared one character at a time.',
            'अस्पष्ट नंबर का एक-एक अंक मिलाना संभव नहीं है।',
          )}
        </p>
      ) : (
        length > 0 && (
          <>
            {missing && (
              <p className="field-error">
                {t(
                  language,
                  'A character is missing from at least one reading. Check the lengths before comparing.',
                  'कम से कम एक नंबर में अक्षर कम हैं। तुलना से पहले लंबाई जाँचें।',
                )}
              </p>
            )}
            <div className="digit-selector">
              <button
                className="icon-button"
                aria-label={t(language, 'Previous position', 'पिछला स्थान')}
                onClick={() => select((index + length - 1) % length)}
              >
                <Icon name="prev" />
              </button>
              <strong>
                {t(language, 'Position ', 'स्थान ')}
                {index + 1} / {length}
              </strong>
              <button
                className="icon-button"
                aria-label={t(language, 'Next position', 'अगला स्थान')}
                onClick={() => select((index + 1) % length)}
              >
                <Icon name="next" />
              </button>
            </div>
            <dl className="digit-view">
              {values.map((value, i) => (
                <div key={i}>
                  <dt>
                    <button className="text-button" onClick={() => onEdit(keys[i])}>
                      {labels[i]}
                    </button>
                  </dt>
                  <dd>{value[index] ?? '—'}</dd>
                </div>
              ))}
            </dl>
            {differences.length > 1 && (
              <button
                className="text-button"
                onClick={() => select(differences.find((n) => n > index) ?? differences[0])}
              >
                {t(language, 'Next difference', 'अगला अंतर')}
              </button>
            )}
          </>
        )
      )}
    </div>
  );
}

type Source = { label: string; file?: File; facts?: DemoCase['facts'] };

function sources({ caseFile, language, files }: WorkbenchProps): Source[] {
  const two = caseFile.kind === 'duplicate-event';
  const first = two
    ? t(language, 'First challan', 'पहला चालान')
    : t(language, 'Challan record', 'चालान रिकॉर्ड');
  const second = two
    ? t(language, 'Second challan', 'दूसरा चालान')
    : t(language, 'Vehicle record', 'वाहन रिकॉर्ड');
  if (!caseFile.synthetic) {
    const roles = {
      challan: first,
      vehicle: second,
      supporting: t(language, 'Supporting file', 'अतिरिक्त फ़ाइल'),
    };
    return selectedUploads(files).map(([key, file]) => ({ label: roles[key], file }));
  }
  // Read original fixtures only. An edited transcription is never a source.
  const original = cases[caseFile.kind];
  const groups: Array<[string, string]> = two
    ? [
        ['challan', first],
        ['second-challan', second],
      ]
    : [
        ['challan', first],
        ['photo', t(language, 'Traffic photograph', 'ट्रैफ़िक फ़ोटो')],
        ['vehicle', second],
      ];
  return groups.map(([key, label]) => ({ label, facts: original.facts.filter((f) => f.source === key) }));
}

function SourceContent({
  source,
  language,
  large = false,
}: {
  source: Source;
  language: Language;
  large?: boolean;
}) {
  const { file, facts } = source;
  if (file)
    return (
      <>
        {file.type === 'application/pdf' && large ? (
          <LocalPdf file={file} language={language} />
        ) : file.type === 'application/pdf' ? (
          <div className="pdf-placeholder">
            <Icon name="file" />
            <strong>{t(language, 'PDF selected', 'PDF चुनी गई')}</strong>
            <p className="help">
              {t(language, 'Open a read-only preview on this device.', 'इसी डिवाइस पर पेज की झलक देखें।')}
            </p>
          </div>
        ) : large ? (
          <LocalImage file={file} language={language} className="source-large" />
        ) : (
          <LocalImage file={file} className="source-preview" language={language} />
        )}
        <bdi className="help">{file.name}</bdi>
      </>
    );
  return (
    <div className="fixture-values">
      {facts?.map((fact) => (
        <div key={fact.key}>
          {large && <span className="help">{pick(language, fact.label)}</span>}
          <strong className={fact.key.endsWith('Plate') ? 'mono' : ''}>
            {fact.key.endsWith('Family')
              ? vehicleFamilyLabel(fact.value, language)
              : fact.key === 'rcColour'
                ? colourLabel(fact.value, language)
                : fact.value}
            {fact.alternatives?.map((a) => (
              <span key={a.value}>
                {' '}
                {t(language, 'or', 'या')} {a.value}
              </span>
            ))}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function EvidenceWorkbench(props: WorkbenchProps) {
  const { language, caseFile, confirmed, onEdit } = props;
  const [tab, setTab] = useState<'sources' | 'digits' | 'dates'>('sources');
  const [openSource, showSource] = useState<number>();
  const all = sources(props);
  const selected = openSource === undefined ? null : all[openSource];
  const duplicate = caseFile.kind === 'duplicate-event';
  return (
    <aside
      aria-live="polite"
      className="workbench"
      aria-label={t(language, 'Evidence tools', 'साक्ष्य की सुविधाएँ')}
    >
      <details className="source-details">
        <summary>
          {duplicate
            ? t(language, 'View both sources and dates', 'दोनों स्रोत और तारीख़ देखें')
            : t(language, 'View sources, plate details and dates', 'स्रोत, नंबर और तारीख़ें देखें')}
        </summary>
        <Segmented
          panelId="source-options"
          value={tab}
          onChange={setTab}
          label={t(language, 'Evidence view', 'साक्ष्य दृश्य')}
          options={
            duplicate
              ? [
                  { id: 'sources', label: t(language, 'Sources', 'स्रोत') },
                  { id: 'dates', label: t(language, 'Dates', 'तारीख़ें') },
                ]
              : [
                  { id: 'sources', label: t(language, 'Sources', 'स्रोत') },
                  { id: 'digits', label: t(language, 'Plate digits', 'नंबर के अंक') },
                  { id: 'dates', label: t(language, 'Dates', 'तारीख़ें') },
                ]
          }
        />
        <div role="tabpanel" id="source-options" tabIndex={0} aria-labelledby={'source-options-' + tab}>
          {tab === 'sources' && (
            <div className="sources">
              {caseFile.synthetic && (
                <p className="help">
                  {t(
                    language,
                    'Original fictional readings. Edits only change your entries.',
                    'काल्पनिक मूल रिकॉर्ड। बदलाव केवल आपकी भरी जानकारी में होंगे।',
                  )}
                </p>
              )}
              {!all.length && (
                <p className="body-copy">
                  {t(
                    language,
                    'No files selected. Compare the entries with your own originals.',
                    'कोई फ़ाइल नहीं चुनी। भरे विवरण अपने मूल रिकॉर्ड से जाँचें।',
                  )}
                </p>
              )}
              {all.map((source, i) => (
                <button
                  key={i}
                  className="source-row"
                  aria-label={t(language, 'Source ', 'स्रोत ') + (i + 1) + ' ' + source.label}
                  onClick={() => showSource(i)}
                >
                  <span>
                    <strong>{source.label}</strong>
                    <Icon name="search" size={18} />
                  </span>
                  <SourceContent source={source} language={language} />
                </button>
              ))}
            </div>
          )}
          {tab === 'digits' && <PlateDetail caseFile={caseFile} language={language} onEdit={onEdit} />}
          {tab === 'dates' && (
            <div className="mt-4">
              {caseFile.synthetic && (
                <p className="help mb-3">
                  {t(language, 'Sample incident', 'उदाहरण की घटना')} · {caseFile.occurredAt}
                </p>
              )}
              {caseFile.issueDate && !caseFile.synthetic && !confirmed.has('notice') ? (
                <p>
                  {t(
                    language,
                    'Confirm the issue date before estimating.',
                    'अनुमान से पहले जारी तारीख़ की पुष्टि करें।',
                  )}
                </p>
              ) : (
                <DateSummary issueDate={caseFile.issueDate} language={language} duplicate={duplicate} />
              )}
            </div>
          )}
        </div>
      </details>
      {selected && (
        <Modal open onClose={() => showSource(undefined)} labelledBy="source-heading" placement="wide">
          <div>
            <DialogHeader
              id="source-heading"
              title={selected.label}
              closeLabel={t(language, 'Close original', 'मूल रिकॉर्ड बंद करें')}
              onClose={() => showSource(undefined)}
            />
            <div className="dialog-body">
              {caseFile.synthetic && (
                <p className="status-text mb-4">{t(language, 'Fictional source', 'काल्पनिक स्रोत')}</p>
              )}
              <SourceContent source={selected} language={language} large />
            </div>
          </div>
        </Modal>
      )}
    </aside>
  );
}
