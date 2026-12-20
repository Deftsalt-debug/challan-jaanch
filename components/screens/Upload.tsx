'use client';

import { useEffect, useRef, useState } from 'react';
import type { ManualCaseKind } from '../../lib/cases';
import { recordLabels, t, type Language } from '../../lib/i18n';
import {
  selectedUploads,
  type TransmissionState,
  type UploadKey,
  type UploadedFiles,
} from '../../lib/uploads';
import { DocumentReader } from '../DocumentReader';
import { Icon } from '../Icon';
import { LocalImage } from '../LocalImage';
import { TransferNotice } from '../TransferNotice';
import { cx, moveSelection } from '../ui';

export type ProcessingMode = 'local' | 'ai';

function FileRow({
  language,
  label,
  description,
  file,
  onFile,
  onReject,
}: {
  onReject: () => void;
  language: Language;
  label: string;
  description: string;
  file?: File;
  onFile: (file?: File) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, drag] = useState(false);
  const [tooMany, setTooMany] = useState(false);
  return (
    <div
      className={cx('file-row', dragging && 'dragging')}
      onDragEnter={(event) => {
        event.preventDefault();
        drag(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) drag(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        drag(false);
        setTooMany(event.dataTransfer.files.length > 1);
        if (event.dataTransfer.files.length === 1) onFile(event.dataTransfer.files[0]);
        else if (event.dataTransfer.files.length > 1) onReject();
      }}
    >
      <input
        ref={picker}
        type="file"
        aria-label={label}
        hidden
        accept="image/jpeg,image/png,application/pdf"
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = '';
          setTooMany(false);
          if (selected) onFile(selected);
        }}
      />
      {file?.type.startsWith('image/') ? (
        <LocalImage file={file} language={language} className="file-thumb" />
      ) : (
        <Icon name={file ? 'file' : 'plus'} size={23} />
      )}
      <div>
        <strong>{label}</strong>
        <p className="help">
          {file ? (
            <>
              <bdi>{file.name}</bdi> (
              {Math.max(0.01, file.size / 1048576).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
                maximumFractionDigits: 2,
              })}{' '}
              MB)
            </>
          ) : (
            description
          )}
        </p>
      </div>
      <div className="file-buttons">
        <button
          className="text-button"
          aria-label={(file ? t(language, 'Replace', 'बदलें') : t(language, 'Choose', 'चुनें')) + ' ' + label}
          onClick={() => picker.current?.click()}
        >
          {file ? t(language, 'Replace', 'बदलें') : t(language, 'Choose', 'चुनें')}
        </button>
        {file && (
          <button
            className="icon-button delete"
            aria-label={t(language, 'Remove ', 'हटाएँ ') + label}
            onClick={() => {
              setTooMany(false);
              onFile();
            }}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      {tooMany && (
        <p className="field-error" role="alert">
          {t(language, 'Choose one file per row.', 'हर पंक्ति में एक ही फ़ाइल चुनें।')}
        </p>
      )}
    </div>
  );
}

interface UploadProps {
  language: Language;
  files: UploadedFiles;
  setFile: (key: UploadKey, file?: File) => void;
  error: string;
  aiConsent: boolean;
  setAiConsent: (allowed: boolean) => void;
  manualKind: ManualCaseKind;
  setManualKind: (kind: ManualCaseKind) => void;
  onAnalyse: () => void;
  onManual: () => void;
  onStartCase: (id: string) => void;
  hasDraft: boolean;
  transmission: TransmissionState;
  onMask: () => void;
}

export function UploadScreen({
  language,
  files,
  setFile,
  error,
  aiConsent,
  setAiConsent,
  manualKind,
  setManualKind,
  onAnalyse,
  onManual,
  onStartCase,
  hasDraft,
  transmission,
  onMask,
}: UploadProps) {
  const fileCount = selectedUploads(files).length;
  const references = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!error) return;
    errorBox.current?.focus({ preventScroll: true });
    errorBox.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [error]);
  const jumpToFiles = () => {
    references.current?.focus({ preventScroll: true });
    references.current?.scrollIntoView({ block: 'start' });
  };
  const duplicate = manualKind === 'duplicate-event';
  const options = [
    {
      id: 'wrong-vehicle',
      icon: 'car',
      label: t(language, 'The photo shows a different vehicle', 'फ़ोटो में दूसरा वाहन दिखता है'),
      hint: t(
        language,
        'Match the number plate and vehicle type to your registration certificate.',
        'नंबर प्लेट और वाहन का प्रकार पंजीकरण प्रमाणपत्र से मिलाएँ।',
      ),
    },
    {
      id: 'duplicate-event',
      icon: 'copies',
      label: t(language, 'Two challans for one incident', 'एक घटना के दो चालान'),
      hint: t(
        language,
        'Compare notice numbers, capture IDs, dates, times, cameras and amounts.',
        'चालान नंबर, कैप्चर आईडी, तारीख़, समय, कैमरे और राशि मिलाएँ।',
      ),
    },
  ] as const;
  const roles = recordLabels(language, duplicate);
  const labels = [
    ['challan', roles.challan, t(language, 'The original notice', 'मूल नोटिस')],
    [
      'vehicle',
      roles.vehicle,
      duplicate
        ? t(language, 'The other notice', 'दूसरा नोटिस')
        : t(language, 'Your registration certificate (RC)', 'आपका पंजीकरण प्रमाणपत्र (RC)'),
    ],
    [
      'supporting',
      roles.supporting,
      duplicate
        ? t(language, 'An additional source, if needed', 'ज़रूरत पर एक और रिकॉर्ड')
        : t(language, 'A separate traffic photo, if available', 'अलग ट्रैफ़िक फ़ोटो, यदि उपलब्ध है'),
    ],
  ] as const;
  return (
    <div className="frame workspace">
      <header className="page-heading">
        <h1>{t(language, 'Which records do you have?', 'आपके पास कौन से रिकॉर्ड हैं?')}</h1>
        <p className="lede">
          {t(
            language,
            'You can type directly from paper or keep reference files beside your entries.',
            'कागज़ से विवरण भरें या साथ में देखने के लिए फ़ाइलें चुनें।',
          )}
        </p>
      </header>
      <div className="split-layout">
        <section className="primary-pane">
          <h2 id="comparison-label" className="h2">
            {t(language, 'What looks wrong?', 'क्या ग़लत लग रहा है?')}
          </h2>
          <div className="choice-list" role="radiogroup" aria-labelledby="comparison-label">
            {options.map(({ id, icon, label, hint }, index) => (
              <button
                key={id}
                role="radio"
                aria-checked={id === manualKind}
                tabIndex={id === manualKind ? 0 : -1}
                onClick={() => setManualKind(id)}
                onKeyDown={(event) =>
                  moveSelection(event, index, options.length, (next) => setManualKind(options[next].id))
                }
              >
                <Icon name={icon} size={26} />
                <span>
                  <strong>{label}</strong>
                  <span className="help">{hint}</span>
                </span>
                <span className="radio-dot" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="actions mt-5">
            <button className="btn primary" onClick={onManual}>
              {hasDraft
                ? t(language, 'Enter fields myself · resume', 'ख़ुद भरना जारी रखें')
                : t(language, 'Enter fields myself', 'ख़ुद विवरण भरें')}
            </button>
            <button className="btn secondary mobile-reference" onClick={jumpToFiles}>
              {fileCount ? t(language, 'View files', 'फ़ाइलें देखें') : t(language, 'Add files', 'फ़ाइलें जोड़ें')}
            </button>
            <button className="text-button" onClick={() => onStartCase(manualKind)}>
              <Icon name="play" size={15} />
              {t(language, 'Use sample records', 'उदाहरण देखें')}
            </button>
          </div>
          <p className="privacy-line">
            <Icon name="lock" size={16} />
            {t(
              language,
              'Manual entry stays in this tab. Reloading clears it.',
              'ख़ुद भरी जानकारी इसी टैब में रहती है। दोबारा लोड करने पर मिट जाती है।',
            )}
          </p>
          <div className="mt-4">
            <TransferNotice language={language} state={transmission} />
          </div>
        </section>
        <section className="reference-pane">
          <h2 ref={references} tabIndex={-1} className="h2">
            {t(language, 'Reference files', 'सहायक फ़ाइलें')}{' '}
            <span className="help">{t(language, 'Optional', 'वैकल्पिक')}</span>
          </h2>
          <p className="help mt-2">
            {t(
              language,
              'JPG, PNG or PDF. Up to 10 MB each. View a copy on this device during review.',
              'JPG, PNG या PDF। हर फ़ाइल 10 MB तक। जाँच करते समय इसी डिवाइस पर फ़ाइल की झलक देखें।',
            )}
          </p>
          {error && (
            <div ref={errorBox} tabIndex={-1} role="alert" className="callout callout-bad mt-4">
              {error}
            </div>
          )}
          <div className="file-list">
            {labels.map(([key, label, description]) => (
              <FileRow
                key={key}
                label={label}
                description={description}
                language={language}
                file={files[key]}
                onReject={() => setAiConsent(false)}
                onFile={(file) => setFile(key, file)}
              />
            ))}
          </div>
          {fileCount > 0 && (
            <button className="btn primary mobile-reference mt-3" onClick={onManual}>
              {hasDraft
                ? t(language, 'Resume review', 'जाँच जारी रखें')
                : t(language, 'Review with these files', 'इन फ़ाइलों के साथ जाँचें')}
            </button>
          )}
          <button className="text-button" onClick={onMask}>
            <Icon name="mask" size={18} />
            {t(language, 'Hide details on a copy', 'कॉपी पर जानकारी ढकें')}
          </button>
          {duplicate ? (
            <p className="help mt-2">
              {t(language, 'Two notices must be compared by hand.', 'दो चालान के लिए विवरण ख़ुद भरें।')}
            </p>
          ) : (
            <DocumentReader
              key={manualKind}
              language={language}
              files={files}
              error={error}
              aiConsent={aiConsent}
              setAiConsent={setAiConsent}
              onAnalyse={onAnalyse}
              onManual={onManual}
            />
          )}
        </section>
      </div>
    </div>
  );
}

export function ProcessingScreen({
  mode,
  language,
  onCancel,
}: {
  mode: ProcessingMode;
  language: Language;
  onCancel: () => void;
}) {
  return (
    <div className="frame workspace">
      <h1>
        {mode === 'ai'
          ? t(language, 'Preparing document reading', 'दस्तावेज़ पढ़ने की तैयारी')
          : t(language, 'Preparing local files', 'स्थानीय फ़ाइलें तैयार हो रही हैं')}
      </h1>
      <p className="lede mt-3" role="status">
        {mode === 'ai'
          ? t(
              language,
              'Checking availability and reading selected files. Cancelling cannot recall files that have already been sent.',
              'सेवा और चुनी फ़ाइलें जाँची जा रही हैं। रद्द करने पर पहले भेजी फ़ाइलें वापस नहीं आ सकतीं।',
            )
          : t(language, 'Checking the files in this browser.', 'इसी ब्राउज़र में फ़ाइलों की जाँच हो रही है।')}
      </p>
      <button className="btn secondary mt-6" onClick={onCancel}>
        {t(language, 'Cancel reading', 'पढ़ना रद्द करें')}
      </button>
    </div>
  );
}
