'use client';

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/Modal';
import { Shell } from '../components/Shell';
import { Home } from '../components/screens/Home';
import type { ProcessingMode } from '../components/screens/Upload';
import { assessCase, cases, cloneCase, type ManualCaseKind } from '../lib/cases';
import { bi, pick, recordLabels, t, type Bilingual } from '../lib/i18n';
import { useJourney } from '../lib/use-journey';
import { useLanguage } from '../lib/use-language';
import { changeReview, startReview, type Review, type ReviewAction, type Stage } from '../lib/workflow';
import {
  fileIssue,
  mergeTransmission,
  fitsExtractionLimit,
  selectedUploads,
  type FileHashes,
  type TransmissionState,
  type UploadKey,
  type UploadedFiles,
} from '../lib/uploads';

const UploadScreen = lazy(() =>
  import('../components/screens/Upload').then((m) => ({ default: m.UploadScreen })),
);
const ProcessingScreen = lazy(() =>
  import('../components/screens/Upload').then((m) => ({ default: m.ProcessingScreen })),
);
const HowItWorksDrawer = lazy(() =>
  import('../components/ProductGuide').then((m) => ({ default: m.HowItWorksDrawer })),
);
const OfficialLinks = lazy(() =>
  import('../components/ProductGuide').then((m) => ({ default: m.OfficialLinks })),
);
const ReviewScreen = lazy(() =>
  import('../components/screens/Review').then((m) => ({ default: m.ReviewScreen })),
);
const ResultScreen = lazy(() =>
  import('../components/screens/Result').then((m) => ({ default: m.ResultScreen })),
);
const PacketScreen = lazy(() =>
  import('../components/screens/Packet').then((m) => ({ default: m.PacketScreen })),
);
const ScamShield = lazy(() => import('../components/ScamShield').then((m) => ({ default: m.ScamShield })));
const PaymentHelp = lazy(() => import('../components/PaymentHelp').then((m) => ({ default: m.PaymentHelp })));
const DateTool = lazy(() => import('../components/DateTool').then((m) => ({ default: m.DateTool })));
const PhotoMask = lazy(() => import('../components/PhotoMask').then((m) => ({ default: m.PhotoMask })));

type Tool = 'guide' | 'services' | 'date' | 'mask';
type Pending = { kind: 'home' } | { kind: 'sample'; id: string } | { kind: 'change'; apply: () => void };
const failedRead = bi(
  'This file could not be read as a JPG, PNG or PDF. Replace it or remove it to enter fields by hand.',
  'फ़ाइल JPG, PNG या PDF के रूप में नहीं पढ़ी जा सकी। इसे बदलें या हटाकर फ़ील्ड ख़ुद भरें।',
);

export default function HomePage() {
  const [language, toggleLanguage] = useLanguage();
  const [review, setReview] = useState<Review | null>(null);
  const [selectedKey, setSelectedKey] = useState<string>();
  const [files, setFiles] = useState<UploadedFiles>({});
  const [fileHashes, setFileHashes] = useState<FileHashes>({});
  const [uploadError, setUploadError] = useState<Bilingual | null>(null);
  const [notice, setNotice] = useState<Bilingual | null>(null);
  const [processingMode, setProcessingMode] = useState<ProcessingMode>('local');
  const [tool, openTool] = useState<Tool | null>(null);
  const closeTool = () => openTool(null);
  const [aiConsent, setAiConsent] = useState(false);
  const [manualKind, setManualKind] = useState<ManualCaseKind>('wrong-vehicle');
  const [transmission, setTransmission] = useState<TransmissionState>('none');
  const [pending, setPending] = useState<Pending | null>(null);
  const request = useRef<AbortController | null>(null);
  const assessment = useMemo(() => (review ? assessCase(review.caseFile, review.confirmed) : null), [review]);
  const hasDraft = !!review && !review.caseFile.synthetic;
  const hasWork = hasDraft || selectedUploads(files).length > 0 || transmission !== 'none';
  const cancel = () => {
    setSelectedKey(undefined);
    request.current?.abort();
    request.current = null;
    setAiConsent(false);
    setPending(null);
    closeTool();
  };
  const { stage, go } = useJourney(assessment, cancel);

  useEffect(() => () => request.current?.abort(), []);

  const clearReview = () => {
    cancel();
    setReview(null);
    setNotice(null);
    setFileHashes({});
    setUploadError(null);
  };
  const replace = (intent: Pending) => {
    clearReview();
    if (intent.kind === 'change') {
      intent.apply();
      return;
    }
    setTransmission('none');
    setFiles({});
    setManualKind(
      intent.kind === 'sample' && intent.id === 'duplicate-event' ? 'duplicate-event' : 'wrong-vehicle',
    );
    if (intent.kind === 'sample') {
      setReview(startReview(cloneCase(cases[intent.id] ?? cases['wrong-vehicle'])));
      go('review', true);
    } else go('home', true);
  };
  const askBeforeReplacing = (intent: Pending) => {
    if (intent.kind === 'change' ? hasDraft : hasWork) setPending(intent);
    else replace(intent);
  };
  const reset = () => askBeforeReplacing({ kind: 'home' });
  const startCase = (id: string) => askBeforeReplacing({ kind: 'sample', id });
  const setFile = (key: UploadKey, file?: File) => {
    setAiConsent(false);
    const issue = file && fileIssue(file);
    if (issue) {
      setUploadError(
        issue === 'large'
          ? bi(
              'This file exceeds 10 MB. Your selection is unchanged. Choose a smaller copy.',
              'फ़ाइल 10 MB से बड़ी है। चुनाव नहीं बदला। छोटी कॉपी चुनें।',
            )
          : bi(
              'Choose a non-empty JPG, PNG or PDF. Your selection is unchanged.',
              'ऐसी JPG, PNG या PDF चुनें जो खाली न हो। चुनाव नहीं बदला।',
            ),
      );
      return;
    }
    askBeforeReplacing({ kind: 'change', apply: () => setFiles((current) => ({ ...current, [key]: file })) });
  };
  const chooseKind = (next: ManualCaseKind) => {
    if (next === manualKind) return;
    const change: Pending = {
      kind: 'change',
      apply: () => {
        setManualKind(next);
        // A vehicle record must never silently become a second challan or vice versa.
        setFiles((current) => ({ challan: current.challan, supporting: current.supporting }));
      },
    };
    if (files.vehicle || hasDraft) setPending(change);
    else replace(change);
  };
  const prepare = async (mode: ProcessingMode) => {
    if (request.current) return;
    if (
      mode === 'ai' &&
      (uploadError ||
        !aiConsent ||
        !fitsExtractionLimit(files) ||
        manualKind !== 'wrong-vehicle' ||
        !files.challan ||
        !files.vehicle)
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setAiConsent(false);
    setProcessingMode(mode);
    setUploadError(null);
    go('processing');
    try {
      const { prepareCase } = await import('../lib/case-preparation');
      if (controller.signal.aborted) return;
      const prepared = await prepareCase({
        files,
        kind: manualKind,
        mode,
        consent: aiConsent,
        signal: controller.signal,
        onDispatch: () => setTransmission(mergeTransmission(transmission, 'openai_attempted_unconfirmed')),
      });
      if (controller.signal.aborted) return;
      setReview(startReview(prepared.caseFile));
      setSelectedKey(undefined);
      setTransmission(mergeTransmission(transmission, prepared.transmission));
      setNotice(prepared.notice);
      setFileHashes(prepared.hashes);
      go('review');
    } catch {
      if (controller.signal.aborted) return;
      setUploadError(failedRead);
      go('upload');
    } finally {
      if (request.current === controller) request.current = null;
    }
  };
  const startPreparation = (mode: ProcessingMode) => {
    if (hasDraft && mode === 'local') {
      go('review');
      return;
    }
    if (hasDraft) setPending({ kind: 'change', apply: () => void prepare(mode) });
    else void prepare(mode);
  };
  const edit = (action: ReviewAction) =>
    setReview((current) => (current ? changeReview(current, action) : null));
  const inspect = (key?: string) => {
    setSelectedKey(key);
    go('review');
  };
  const navigate = (next: Stage) => {
    cancel();
    if (stage !== next) go(next);
  };
  const back = () => window.history.back();
  const showDates = () => openTool('date');
  const showMask = () => {
    setAiConsent(false);
    openTool('mask');
  };
  const showPayment = () => navigate('payment');
  const showScam = () => navigate('scam');
  const toHome = () => {
    if (review?.caseFile.synthetic) reset();
    else navigate('home');
  };
  const changing = pending?.kind === 'change';
  const startingSample = pending?.kind === 'sample';
  return (
    <>
      <Shell
        stage={stage}
        language={language}
        onLanguage={toggleLanguage}
        onHome={toHome}
        onServices={() => openTool('services')}
        onDelete={reset}
        onHelp={() => openTool('guide')}
        onStep={navigate}
      >
        <Suspense
          fallback={
            <p className="frame py-8" role="status">
              {t(language, 'Opening tool…', 'टूल खुल रहा है…')}
            </p>
          }
        >
          {stage === 'home' && (
            <Home
              language={language}
              onStartCase={startCase}
              onUpload={() => navigate('upload')}
              onDates={showDates}
              onMask={showMask}
              onPayment={showPayment}
              onDelete={reset}
              resume={hasWork ? () => navigate(hasDraft ? 'review' : 'upload') : undefined}
            />
          )}
          {stage === 'scam' && <ScamShield language={language} onBack={back} />}
          {stage === 'payment' && (
            <PaymentHelp language={language} onBack={back} onScam={showScam} onMask={showMask} />
          )}
          {stage === 'upload' && (
            <UploadScreen
              language={language}
              files={files}
              setFile={setFile}
              error={uploadError ? pick(language, uploadError) : ''}
              aiConsent={aiConsent}
              hasDraft={hasDraft}
              transmission={transmission}
              onMask={showMask}
              setAiConsent={setAiConsent}
              manualKind={manualKind}
              setManualKind={chooseKind}
              onAnalyse={() => startPreparation('ai')}
              onManual={() => startPreparation('local')}
              onStartCase={startCase}
            />
          )}
          {stage === 'processing' && (
            <ProcessingScreen mode={processingMode} language={language} onCancel={back} />
          )}
          {stage === 'review' && review && (
            <ReviewScreen
              {...review}
              language={language}
              selectedKey={selectedKey}
              transmission={transmission}
              notice={notice ? pick(language, notice) : ''}
              files={files}
              onChange={(key, value) => edit({ kind: 'value', key, value })}
              onClarity={(key, clear) => edit({ kind: 'clarity', key, clear })}
              onConfirm={(key) => edit({ kind: 'confirm', key })}
              onDetail={(key, value) => edit({ kind: 'detail', key, value })}
              onCompare={() => navigate('result')}
            />
          )}
          {stage === 'result' && review && assessment && (
            <ResultScreen
              caseFile={review.caseFile}
              language={language}
              assessment={assessment}
              onPacket={() => navigate('packet')}
              onDates={showDates}
              onPayment={showPayment}
              onReview={inspect}
              onStartCase={startCase}
            />
          )}
          {stage === 'packet' && review && assessment && (
            <PacketScreen
              key={language}
              {...review}
              files={files}
              fileHashes={fileHashes}
              transmissionState={transmission}
              onMask={showMask}
              onPayment={showPayment}
              language={language}
              assessment={assessment}
              onReview={inspect}
            />
          )}
        </Suspense>
      </Shell>
      <Suspense
        fallback={
          <div className="tool-wait" role="status">
            {t(language, 'Opening tool…', 'टूल खुल रहा है…')}
          </div>
        }
      >
        {tool === 'guide' && (
          <HowItWorksDrawer
            stage={stage}
            outcome={assessment?.outcome}
            language={language}
            onClose={closeTool}
          />
        )}
        {tool === 'services' && <OfficialLinks language={language} onClose={closeTool} />}
        {tool === 'date' && (
          <DateTool
            language={language}
            onClose={closeTool}
            issueDate={stage === 'result' ? review?.caseFile.issueDate : undefined}
            duplicate={stage === 'result' && review?.caseFile.kind === 'duplicate-event'}
          />
        )}
        {tool === 'mask' && (
          <PhotoMask
            language={language}
            onClose={closeTool}
            records={
              stage === 'upload' || stage === 'packet'
                ? {
                    files,
                    labels: recordLabels(language, manualKind === 'duplicate-event'),
                    replace:
                      stage === 'upload'
                        ? (key, file) => {
                            closeTool();
                            setFile(key, file);
                          }
                        : undefined,
                  }
                : undefined
            }
          />
        )}
      </Suspense>
      <ConfirmDialog
        open={!!pending}
        title={
          changing
            ? t(language, 'Replace these details?', 'ये विवरण बदलें?')
            : startingSample
              ? t(language, 'Clear this case and open the sample?', 'यह केस मिटाकर उदाहरण खोलें?')
              : t(language, 'Delete this case?', 'यह केस मिटाएँ?')
        }
        body={
          changing
            ? t(
                language,
                'Changing the source or reading it again clears earlier edits and confirmations. A change of comparison also removes the second file.',
                'स्रोत बदलने या दोबारा पढ़ने पर पहले के बदलाव और पुष्टि मिट जाएँगे। तुलना बदलने पर दूसरी फ़ाइल भी हट जाएगी।',
              )
            : t(
                language,
                'Your entries, confirmations and selected files will be cleared from this tab. You cannot undo this.',
                'आपकी प्रविष्टियाँ, पुष्टि और चुनी फ़ाइलें इस टैब से हट जाएँगी। इसे वापस नहीं लिया जा सकता।',
              )
        }
        confirmLabel={
          changing
            ? t(language, 'Replace details', 'विवरण बदलें')
            : startingSample
              ? t(language, 'Clear and open sample', 'मिटाकर उदाहरण खोलें')
              : t(language, 'Delete case', 'केस मिटाएँ')
        }
        cancelLabel={t(language, 'Keep working', 'काम जारी रखें')}
        onConfirm={() => {
          if (pending) replace(pending);
        }}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
