'use client';

import { useRef, useState } from 'react';
import type { Assessment } from '../../lib/cases';
import { grievanceFor } from '../../lib/grievance';
import { type Language, pick, t } from '../../lib/i18n';
import { buildBrief, previewFor, type EvidenceSources, type Packet } from '../../lib/packet';
import { GRIEVANCE_URL } from '../../lib/routes';
import { usePacket } from '../../lib/use-packet';
import type { Review } from '../../lib/workflow';
import { CopyAction } from '../CopyAction';
import { Icon } from '../Icon';
import { NextSteps } from '../NextSteps';
import { TransferNotice } from '../TransferNotice';
import { Segmented } from '../ui';

interface PacketScreenProps extends Review, EvidenceSources {
  language: Language;
  assessment: Assessment;
  onReview: () => void;
  onMask: () => void;
  onPayment: () => void;
}

function PortalNote({ packet }: { packet: Packet }) {
  const { language } = packet;
  const draft = grievanceFor(packet);
  const [text, setText] = useState(draft);
  return (
    <div className="portal-note">
      <label className="field-label" htmlFor="portal-text">
        {t(language, 'Edit the suggested wording', 'सुझाया गया मसौदा बदलें')}
      </label>
      <p className="help mb-3" id="portal-warning">
        {t(
          language,
          'Changes affect this note only. Anything you type is copied as written, even in masked mode.',
          'बदलाव सिर्फ़ इस मसौदे पर लागू होंगे। छिपे नंबर के मोड में भी आप जो लिखेंगे, वैसा ही कॉपी होगा।',
        )}
      </p>
      <textarea
        id="portal-text"
        maxLength={500}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby="portal-warning note-count"
        value={text}
        rows={7}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="note-edit">
        <span id="note-count" className="help">
          {text.length}/500 {t(language, 'characters', 'अक्षर')}
        </span>
        <button className="text-button" disabled={text === draft} onClick={() => setText(draft)}>
          {t(language, 'Restore draft', 'मसौदा वापस लाएँ')}
        </button>
      </div>
      {text !== draft && (
        <p className="help mb-3" role="status">
          {t(
            language,
            'Copy your edits before changing mode, language or approval, or leaving this page. Those actions reset this note.',
            'मोड, भाषा या मंज़ूरी बदलने या पेज छोड़ने से पहले अपना मसौदा कॉपी करें। इनसे बदलाव मिट जाते हैं।',
          )}
        </p>
      )}
      <CopyAction
        language={language}
        text={text}
        label={t(language, 'Copy grievance note', 'शिकायत का मसौदा कॉपी करें')}
        fallbackLabel={t(language, 'Grievance note to copy', 'कॉपी करने के लिए शिकायत का मसौदा')}
      />
    </div>
  );
}

function PacketPreview({ packet, onReview }: { packet: Packet; onReview: () => void }) {
  const { language } = packet;
  return (
    <section className="packet-preview">
      <div className="preview-head">
        <h2 className="h2">{t(language, 'Evidence summary', 'साक्ष्य का सार')}</h2>
        <button className="text-button" onClick={() => onReview()}>
          <Icon name="edit" size={16} />
          {t(language, 'Edit facts', 'विवरण बदलें')}
        </button>
      </div>
      {packet.synthetic && (
        <p className="demo-warning">
          {t(language, 'Fictional example. Do not submit.', 'काल्पनिक उदाहरण। जमा न करें।')}
        </p>
      )}
      <dl className="reading-list">
        {packet.hasNumber && (
          <div>
            <dt>
              {packet.duplicate
                ? t(language, 'Notice numbers', 'चालान नंबर')
                : t(language, 'Challan number', 'चालान नंबर')}
            </dt>
            <dd>
              <bdi className="mono">{packet.number}</bdi>
            </dd>
          </div>
        )}
        {packet.plate && (
          <div>
            <dt>{t(language, 'Registration', 'पंजीकरण नंबर')}</dt>
            <dd>
              <bdi className="mono">{packet.plate}</bdi>
            </dd>
          </div>
        )}
        {packet.packetMode === 'official' && (
          <>
            <div>
              <dt>
                {packet.duplicate
                  ? t(language, 'First notice issue date', 'पहला चालान जारी होने की तारीख़')
                  : t(language, 'Issue date', 'जारी तारीख़')}
              </dt>
              <dd>{packet.issue}</dd>
            </div>
            <div>
              <dt>
                {packet.duplicate
                  ? t(language, 'First notice estimate', 'पहले चालान का अनुमान')
                  : t(language, 'Estimated date to check', 'जाँचने की अनुमानित तारीख़')}
              </dt>
              <dd>{packet.estimate}</dd>
            </div>
          </>
        )}
      </dl>
      {packet.packetMode === 'official' && packet.duplicate && (
        <p className="help">
          {t(
            language,
            'Check each notice’s dates separately with the issuer.',
            'हर चालान की तारीख़ अलग से विभाग से जाँचें।',
          )}
        </p>
      )}
      {packet.claims.map((item) => (
        <article key={item.id}>
          <h3 className="h3">{item.title}</h3>
          <p>{pick(language, item.statement)}</p>
          {item.limits.map((limit) => (
            <p className="help" key={limit.en}>
              {pick(language, limit)}
            </p>
          ))}
        </article>
      ))}
      {packet.sourceFacts.length > 0 && (
        <details className="disclosure">
          <summary>{t(language, 'Included source details', 'शामिल स्रोत विवरण')}</summary>
          <dl className="reading-list">
            {packet.sourceFacts.map((row) => (
              <div key={row.key}>
                <dt>{row.label}</dt>
                <dd>
                  <bdi>{row.value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}

export function PacketScreen(props: PacketScreenProps) {
  const { language, caseFile, assessment, onReview, onMask, onPayment, transmissionState } = props;
  const { packetMode, setPacketMode, attested, setAttested, exporting, exportError, onDownload, onManifest } =
    usePacket(props);
  const approval = useRef<HTMLInputElement>(null);
  const masked = packetMode === 'redacted';
  const packet = previewFor({ ...props, packetMode });
  const brief = attested ? buildBrief(packet) : '';
  function jump() {
    approval.current?.focus({ preventScroll: true });
    approval.current?.scrollIntoView({ block: 'center' });
  }
  return (
    <div className="frame workspace packet-page">
      <header className="page-heading">
        <h1>{t(language, 'Review your packet', 'अपना पैकेट जाँचें')}</h1>
        <p className="lede">
          {t(
            language,
            'Choose how much to share. Files are created on this device. Nothing is submitted.',
            'तय करें कि कितनी जानकारी देनी है। फ़ाइलें इसी डिवाइस पर बनेंगी। अपने आप कुछ जमा नहीं होता।',
          )}
        </p>
        <div className="mode-row">
          <Segmented
            panelId="packet-contents"
            value={packetMode}
            onChange={setPacketMode}
            label={t(language, 'Packet mode', 'पैकेट का प्रकार')}
            options={[
              { id: 'redacted', label: t(language, 'Masked IDs', 'छिपे नंबर') },
              { id: 'official', label: t(language, 'Full details', 'पूरा विवरण') },
            ]}
          />
          <button className="text-button" onClick={jump}>
            {t(language, 'Jump to download options', 'डाउनलोड विकल्प पर जाएँ')}
            <Icon name="down" size={16} />
          </button>
        </div>
      </header>
      <div
        className="split-layout export-layout"
        id="packet-contents"
        role="tabpanel"
        aria-labelledby={'packet-contents-' + packetMode}
      >
        <div className="primary-pane">
          <PacketPreview packet={packet} onReview={onReview} />
          <div className="mt-4">
            <TransferNotice language={language} state={transmissionState} />
          </div>
        </div>
        <div className="export-actions">
          <section className="download-area">
            <h2 className="h2">{t(language, 'Save a copy', 'कॉपी सहेजें')}</h2>
            <p className={masked ? 'body-copy' : 'callout callout-warn'} role="status">
              {masked
                ? t(
                    language,
                    'Only parts of the IDs are visible. Case dates, original filenames and file hashes are hidden. The details may still identify you.',
                    'नंबरों के कुछ हिस्से ही दिखेंगे। मामले की तारीख़ें, मूल फ़ाइलों के नाम और हैश छिपे हैं। फिर भी पहचान संभव है।',
                  )
                : t(
                    language,
                    'Includes complete IDs and confirmed source details. The manifest can also include filenames and file hashes. Share only with a trusted recipient.',
                    'सभी नंबर और पुष्ट स्रोत विवरण शामिल हैं। सूची में फ़ाइल के नाम और हैश भी हो सकते हैं। केवल भरोसेमंद व्यक्ति या विभाग को दें।',
                  )}
            </p>
            <label className="check-row">
              <input
                ref={approval}
                type="checkbox"
                id="packet-approval"
                checked={attested}
                onChange={(event) => setAttested(event.target.checked)}
              />
              <strong>
                {masked
                  ? t(
                      language,
                      'I checked the summary and approve this masked copy.',
                      'मैंने सार जाँच लिया है और छिपे नंबर वाली कॉपी मंज़ूर है।',
                    )
                  : t(
                      language,
                      'I checked the summary and approve including the full details.',
                      'मैंने सार जाँच लिया है और पूरा विवरण शामिल करना मंज़ूर है।',
                    )}
              </strong>
            </label>
            <button
              className="btn primary"
              disabled={!attested || exporting}
              aria-busy={exporting}
              onClick={onDownload}
            >
              <Icon name="download" size={19} />
              {exporting
                ? t(language, 'Creating PDF…', 'PDF बन रही है…')
                : t(language, 'Download evidence PDF', 'साक्ष्य PDF डाउनलोड करें')}
            </button>
            <div className="other-formats">
              <button className="text-button" disabled={!attested} onClick={onManifest}>
                <Icon name="file" size={17} />
                {t(language, 'Download manifest.json', 'manifest.json डाउनलोड करें')}
              </button>
              <CopyAction
                language={language}
                text={brief}
                className="text-button"
                disabled={!attested}
                label={
                  masked
                    ? t(language, 'Copy masked brief', 'छिपे नंबर वाला सार कॉपी करें')
                    : t(language, 'Copy full brief', 'पूरा सार कॉपी करें')
                }
                fallbackLabel={t(language, 'Evidence brief to copy', 'कॉपी करने के लिए साक्ष्य का सार')}
              />
            </div>
            {exportError && (
              <p className="field-error" role="alert">
                {exportError}
              </p>
            )}
            <p className="help">
              {t(
                language,
                'The JSON file lists sources and checks. No download contains the original files.',
                'JSON फ़ाइल में स्रोत और जाँच की सूची है। किसी भी डाउनलोड में मूल फ़ाइलें शामिल नहीं हैं।',
              )}
            </p>
          </section>
          <section className="portal">
            <h2 className="h2">{t(language, 'A note for the grievance form', 'शिकायत फ़ॉर्म का मसौदा')}</h2>
            <p className="body-copy">
              {t(
                language,
                'The national form allows 500 characters and JPG, JPEG or PNG images. Keep your summary PDF for reference. Follow the form’s directions for Delhi or NextGen.',
                'राष्ट्रीय फ़ॉर्म पर 500 अक्षर और JPG, JPEG या PNG चित्र मान्य हैं। सार की PDF अपने पास रखें। दिल्ली या NextGen के लिए फ़ॉर्म के निर्देश देखें।',
              )}
            </p>
            <div className="route-links">
              <a href={GRIEVANCE_URL} target="_blank" rel="noreferrer">
                {t(language, 'Check the official form', 'आधिकारिक फ़ॉर्म देखें')}{' '}
                <Icon name="external" size={17} />
              </a>
              <button className="text-button" onClick={onMask}>
                <Icon name="mask" size={17} />
                {t(language, 'Mask a photo or PDF page', 'फ़ोटो या PDF पेज की जानकारी ढकें')}
              </button>
            </div>
            {attested ? (
              <PortalNote key={packetMode} packet={packet} />
            ) : (
              <p className="help">
                {t(
                  language,
                  'Approve this summary to edit and copy a draft.',
                  'मसौदा बदलने और कॉपी करने के लिए ऊपर सार मंज़ूर करें।',
                )}
              </p>
            )}
          </section>
          <NextSteps
            language={language}
            issueDate={caseFile.issueDate}
            outcome={assessment.outcome}
            onPayment={onPayment}
          />
        </div>
      </div>
    </div>
  );
}
