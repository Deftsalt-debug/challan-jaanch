'use client';

import { usePacket } from '../../lib/use-packet';
import type { Review } from '../../lib/workflow';
import { shownChallanNumber, shownPlateValue, type EvidenceSources } from '../../lib/packet';
import {
  Assessment,
  deadlineFor,
  formatDate,
  isValidIsoDate,
  redactCaseText,
  ruleClockApplies,
} from '../../lib/cases';
import { Language, pick, t } from '../../lib/i18n';
import { OFFICIAL_ECHALLAN_URL } from '../../lib/scam-shield';
import { NextSteps } from '../NextSteps';
import { Callout, Segmented } from '../ui';

interface PacketScreenProps extends Review, EvidenceSources {
  language: Language;
  assessment: Assessment;
  onReview: () => void;
}

export function PacketScreen(props: PacketScreenProps) {
  const { caseFile, language, assessment, onReview } = props;
  const {
    packetMode,
    setPacketMode,
    attested,
    setAttested,
    exporting,
    exportError,
    onDownload,
    onManifest,
    copyBrief,
    copiedBrief,
    manualCopy,
  } = usePacket(props);
  const shownPlate = shownPlateValue(caseFile, packetMode);
  const shownChallan = shownChallanNumber(caseFile, packetMode, language);
  const deadline = ruleClockApplies(caseFile.issueDate) ? deadlineFor(caseFile) : null;
  const issueDate = isValidIsoDate(caseFile.issueDate)
    ? formatDate(caseFile.issueDate, language)
    : t(language, 'Not confirmed', 'पुष्ट नहीं');

  return (
    <div className="container-x py-8 sm:py-12">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">{t(language, 'Step 4 of 4', 'चरण 4 / 4')}</p>
          <h1 className="h1 mt-1">{t(language, 'Your evidence packet', 'आपका साक्ष्य पैकेट।')}</h1>
          <p className="lede mt-3 max-w-2xl">
            {t(
              language,
              'Review the summary before saving it. Nothing is filed or paid here.',
              'सहेजने से पहले सार जाँचें। यहाँ भुगतान या शिकायत दर्ज नहीं होती।',
            )}
          </p>
        </div>
        <Segmented
          value={packetMode}
          onChange={setPacketMode}
          label={t(language, 'Packet mode', 'पैकेट मोड')}
          options={[
            { id: 'redacted', label: t(language, 'Masked IDs', 'छिपे नंबर') },
            { id: 'official', label: t(language, 'Full details', 'पूरा विवरण') },
          ]}
        />
      </div>

      {packetMode === 'official' && (
        <Callout role="alert" tone="warn" className="mt-4">
          {t(
            language,
            'This version includes full identifiers. Keep it private. Switching versions clears your approval.',
            'इस कॉपी में पूरे पहचान नंबर हैं। इसे निजी रखें। कॉपी बदलने पर आपकी सहमति हट जाएगी।',
          )}
        </Callout>
      )}
      <button
        type="button"
        className="btn btn-ghost mt-2 lg:hidden"
        onClick={() => {
          const approval = document.getElementById('packet-approval');
          approval?.focus({ preventScroll: true });
          approval?.closest('aside')?.scrollIntoView({ block: 'start' });
        }}
      >
        {t(language, 'Jump to download options ↓', 'डाउनलोड के विकल्प देखें ↓')}
      </button>

      <div className="mt-4 grid gap-5 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_345px] lg:gap-8">
        <article className="card min-w-0 wrap-anywhere p-4 sm:p-8">
          <header className="border-b-2 border-ink pb-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-bad">
                  {t(language, 'Not government-issued', 'सरकार द्वारा जारी नहीं')} ·{' '}
                  {caseFile.synthetic
                    ? t(language, 'fictional case', 'नकली नमूना')
                    : t(language, 'citizen prepared', 'नागरिक द्वारा बनाया')}
                </p>
                <h2 className="h2 mt-1">
                  {t(language, 'Citizen-prepared evidence summary', 'नागरिक द्वारा बनाया साक्ष्य सारांश')}
                </h2>
              </div>
              <div className="help text-left sm:text-right">
                <p>
                  {t(language, 'Packet', 'पैकेट')} <span className="mono">{caseFile.id}</span>
                </p>
                <p>{t(language, 'Schema 1.1', 'स्कीमा 1.1')}</p>
              </div>
            </div>
          </header>
          <dl className="packet-ids grid gap-3 border-b border-line py-4 sm:grid-cols-3">
            <div>
              <dt className="help">{t(language, 'Challan', 'चालान')}</dt>
              <dd className="mono mt-1 break-all font-semibold">{shownChallan}</dd>
            </div>
            <div>
              <dt className="help">{t(language, 'Vehicle identifier', 'वाहन पहचान')}</dt>
              <dd className="mono mt-1 break-all font-semibold">
                {shownPlate || t(language, 'Not confirmed', 'पुष्ट नहीं')}
              </dd>
            </div>
            <div>
              <dt className="help">{t(language, 'Issue date', 'जारी तारीख़')}</dt>
              <dd className="mt-1 font-semibold">{issueDate}</dd>
            </div>
          </dl>
          <section className="py-6">
            <h3 className="h3">{t(language, 'What the records show', 'रिकॉर्ड से क्या पता चलता है')}</h3>
            <ol className="mt-4 space-y-3">
              {assessment.findings.map((finding, index) => (
                <li key={finding.id} className="flex gap-3 rounded-[var(--radius-sm)] bg-surface-2 p-3 sm:p-4">
                  <span className="step-number">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="font-semibold">{pick(language, finding.title)}</p>
                    <p className="help mt-1">
                      {packetMode === 'redacted'
                        ? redactCaseText(pick(language, finding.neutralClaim), caseFile)
                        : pick(language, finding.neutralClaim)}
                    </p>
                    <p className="mono mt-2 text-xs text-ink-3">
                      {t(language, 'Sources', 'स्रोत')} · {finding.anchors.join(' · ')}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="grid gap-5 border-t border-line py-6 sm:grid-cols-2">
            <div>
              <h3 className="h3">{t(language, 'Date estimate', 'तारीख़ का अनुमान')}</h3>
              <p className="mt-1 font-semibold">
                {deadline
                  ? `${t(language, 'Estimated date', 'अनुमानित तारीख़')}: ${formatDate(deadline.date, language)}`
                  : t(language, 'Not safely calculated', 'सुरक्षित गणना नहीं हुई')}
              </p>
              <p className="help mt-1">
                {t(
                  language,
                  'CMVR Rule 167 · G.S.R. 48(E) · state procedure must be verified.',
                  'CMVR नियम 167 · G.S.R. 48(E) · राज्य की प्रक्रिया जाँचना ज़रूरी।',
                )}
              </p>
            </div>
            <div>
              <h3 className="h3">{t(language, 'Processing record', 'प्रसंस्करण विवरण')}</h3>
              <p className="help mt-1">
                {t(
                  language,
                  'Original uploads excluded from this packet. No official submission performed. Findings generated from user-confirmed facts and deterministic comparison rules.',
                  'मूल अपलोड इस पैकेट में शामिल नहीं। कोई आधिकारिक आवेदन नहीं किया गया। निष्कर्ष उपयोगकर्ता द्वारा पुष्ट तथ्यों और निश्चित तुलना नियमों से बने हैं।',
                )}
              </p>
            </div>
          </section>
          <footer className="help border-t border-line pt-5 text-ink-3">
            {t(
              language,
              'This summary reports observable conflicts in supplied records. It does not determine legality, guilt, fraud, cloning, or the likely outcome of any grievance.',
              'यह सारांश दिए गए रिकॉर्ड में दिखने वाले अंतर बताता है। यह वैधता, दोष, धोखाधड़ी, क्लोनिंग या किसी शिकायत के संभावित नतीजे का निर्धारण नहीं करता।',
            )}
          </footer>
        </article>

        <aside className="space-y-3 lg:sticky lg:top-[132px] lg:self-start">
          <div className="card-dark p-5">
            <h3 className="h3">{t(language, 'Check before sharing', 'साझा करने से पहले जाँचें')}</h3>
            <p className="mt-2 text-sm text-white/85" role="status">
              {packetMode === 'official'
                ? t(
                    language,
                    'Full identifiers are visible. The manifest includes original filenames and available file hashes. Keep it private.',
                    'पूरे पहचान नंबर दिखते हैं। मैनिफ़ेस्ट में फ़ाइलों के असली नाम और उपलब्ध हैश होंगे। इसे निजी रखें।',
                  )
                : t(
                    language,
                    'Identifiers are masked. Original filenames and file hashes are excluded.',
                    'पहचान नंबर छिपे हैं। असली फ़ाइल नाम और हैश शामिल नहीं हैं।',
                  )}
            </p>
            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-white/15 bg-white/5 p-3">
              <input
                id="packet-approval"
                type="checkbox"
                checked={attested}
                onChange={(event) => setAttested(event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-accent"
              />
              <span className="text-sm leading-relaxed text-white/85">
                {t(
                  language,
                  'I checked the displayed facts against the source records and understand this is not an official or legal conclusion.',
                  'मैंने दिखाए गए तथ्य स्रोत रिकॉर्ड से मिला लिए हैं और समझता/समझती हूँ कि यह कोई आधिकारिक या क़ानूनी निष्कर्ष नहीं है।',
                )}
              </span>
            </label>
            <button
              onClick={onDownload}
              disabled={!attested || exporting}
              className="btn btn-inverse btn-block btn-lg mt-4"
            >
              {exporting
                ? t(language, 'Building PDF…', 'PDF बन रही है…')
                : t(language, 'Download evidence PDF', 'साक्ष्य PDF डाउनलोड करें')}
            </button>
            <button
              onClick={onManifest}
              disabled={!attested}
              className="btn btn-outline-inverse btn-block mt-2"
            >
              {t(language, 'Download manifest.json', 'manifest.json डाउनलोड करें')}
            </button>
            <button
              onClick={copyBrief}
              disabled={!attested}
              aria-live="polite"
              className="btn btn-outline-inverse btn-block mt-2"
            >
              {copiedBrief
                ? t(language, 'Brief copied ✓', 'सार कॉपी हुआ ✓')
                : packetMode === 'redacted'
                  ? t(language, 'Copy masked brief', 'छिपे नंबरों वाला सार कॉपी करें')
                  : t(language, 'Copy full brief', 'पूरा सार कॉपी करें')}
            </button>
            {manualCopy && (
              <label className="mt-3 block text-sm">
                {t(
                  language,
                  'Clipboard unavailable. Select and copy the text below.',
                  'क्लिपबोर्ड उपलब्ध नहीं है। नीचे का सार चुनकर कॉपी करें।',
                )}
                <textarea
                  className="field mt-2"
                  rows={6}
                  readOnly
                  value={manualCopy}
                  onFocus={(event) => event.target.select()}
                />
              </label>
            )}
            <p className="mt-3 text-xs leading-relaxed text-white/80">
              {t(
                language,
                'The PDF and brief use the selected language. The manifest has both English and Hindi text.',
                'PDF और सार चुनी हुई भाषा में हैं। मैनिफ़ेस्ट में अंग्रेज़ी और हिंदी दोनों का पाठ है।',
              )}
            </p>
            {exportError && (
              <Callout tone="bad" role="alert" className="mt-3 text-sm">
                {exportError}
              </Callout>
            )}
          </div>
          <div className="card-flat p-5">
            <h3 className="h3">
              {t(language, 'Continue on the official service', 'आधिकारिक सेवा पर आगे बढ़ें')}
            </h3>
            <p className="help mt-1">
              {t(
                language,
                'Open the portal yourself. No files or login details are transferred to it.',
                'चालान जाँच कोई फ़ाइल या गोपनीय जानकारी नहीं भेजता। आधिकारिक पोर्टल अलग से खोलें और उसके मौजूदा निर्देश पढ़ें।',
              )}
            </p>
            <a
              href={OFFICIAL_ECHALLAN_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-block mt-3"
            >
              {t(language, 'Open the official eChallan portal ↗', 'आधिकारिक ई-चालान पोर्टल खोलें ↗')}
            </a>
          </div>
          <button onClick={onReview} className="btn btn-ghost btn-block">
            {t(language, '← Back to evidence review', '← साक्ष्य जाँच पर लौटें')}
          </button>
        </aside>
      </div>

      <div className="mt-10">
        <NextSteps language={language} outcome={assessment.outcome} deadline={deadline} />
      </div>
    </div>
  );
}
