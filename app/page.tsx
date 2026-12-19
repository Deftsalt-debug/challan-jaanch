'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/Modal';
import { HowItWorksDrawer } from '../components/ProductGuide';
import { ScamShield } from '../components/ScamShield';
import { Shell } from '../components/Shell';
import { Home } from '../components/screens/Home';
import { PacketScreen } from '../components/screens/Packet';
import { ResultScreen } from '../components/screens/Result';
import { ReviewScreen } from '../components/screens/Review';
import { ProcessingScreen, UploadScreen, type ProcessingMode } from '../components/screens/Upload';
import { assessCase, cases, cloneCase, type ManualCaseKind } from '../lib/cases';
import { prepareCase } from '../lib/case-preparation';
import { guideText } from '../lib/guide-text';
import { bi, localeTag, pick, t, type Bilingual } from '../lib/i18n';
import { useJourney } from '../lib/use-journey';
import { useLanguage } from '../lib/use-language';
import { changeReview, startReview, type Review, type ReviewAction, type Stage } from '../lib/workflow';
import {
  fileIssue,
  selectedUploads,
  type FileHashes,
  type TransmissionState,
  type UploadKey,
  type UploadedFiles,
} from '../lib/uploads';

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
  const [guideOpen, setGuideOpen] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [manualKind, setManualKind] = useState<ManualCaseKind>('wrong-vehicle');
  const [transmission, setTransmission] = useState<TransmissionState>('none');
  const [pending, setPending] = useState<Pending | null>(null);
  const request = useRef<AbortController | null>(null);
  const assessment = useMemo(() => (review ? assessCase(review.caseFile, review.confirmed) : null), [review]);
  const hasDraft = !!review && !review.caseFile.synthetic;
  const hasWork = hasDraft || selectedUploads(files).length > 0;
  const cancel = () => {
    request.current?.abort();
    request.current = null;
    setAiConsent(false);
    setPending(null);
    setGuideOpen(false);
  };
  const { stage, go } = useJourney(assessment, cancel);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    document.documentElement.lang = localeTag[language];
  }, [language]);

  const clearReview = () => {
    cancel();
    setReview(null);
    setSelectedKey(undefined);
    setNotice(null);
    setFileHashes({});
    setTransmission('none');
    setUploadError(null);
  };
  const replace = (intent: Pending) => {
    clearReview();
    if (intent.kind === 'change') {
      intent.apply();
      return;
    }
    setFiles({});
    setManualKind('wrong-vehicle');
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
              'The file exceeds the 10 MB limit. Choose a smaller copy.',
              'फ़ाइल 10 MB से बड़ी है। छोटी कॉपी चुनें।',
            )
          : failedRead,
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
    if (mode === 'ai' && (!aiConsent || manualKind !== 'wrong-vehicle' || !files.challan || !files.vehicle))
      return;
    const controller = new AbortController();
    request.current = controller;
    setAiConsent(false);
    setProcessingMode(mode);
    setUploadError(null);
    go('processing');
    try {
      const prepared = await prepareCase({
        files,
        kind: manualKind,
        mode,
        consent: aiConsent,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setReview(startReview(prepared.caseFile));
      setSelectedKey(undefined);
      setTransmission(prepared.transmission);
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
    go(next);
  };
  const closeScam = () => {
    // The checker is only entered by pushing a stage from this app.
    // Back restores the caller through the same eligibility checks as any pop.
    window.history.back();
  };
  const spokenGuide = guideText(stage, language, assessment?.outcome);
  const changing = pending?.kind === 'change';
  return (
    <>
      <Shell
        stage={stage}
        language={language}
        onLanguage={toggleLanguage}
        onHome={reset}
        onScam={() => navigate('scam')}
        onDelete={stage === 'scam' ? closeScam : reset}
        onHelp={() => setGuideOpen(true)}
        onStep={navigate}
        guideText={spokenGuide}
      >
        {stage === 'home' && (
          <>
            {hasWork && (
              <div className="container-x pt-5">
                <div className="callout callout-info flex flex-wrap items-center justify-between gap-3">
                  <p>
                    {t(
                      language,
                      'Your unfinished case is still in this tab.',
                      'आपका अधूरा केस इसी टैब में है।',
                    )}
                  </p>
                  <button className="btn btn-primary" onClick={() => navigate(hasDraft ? 'review' : 'upload')}>
                    {t(language, 'Resume case', 'केस जारी रखें')}
                  </button>
                  <button className="btn btn-ghost" onClick={reset}>
                    {t(language, 'Delete case', 'केस मिटाएँ')}
                  </button>
                </div>
              </div>
            )}
            <Home
              language={language}
              onStartCase={startCase}
              onUpload={() => navigate('upload')}
              onScam={() => navigate('scam')}
            />
          </>
        )}
        {stage === 'scam' && <ScamShield language={language} onBack={closeScam} />}
        {stage === 'upload' && (
          <UploadScreen
            language={language}
            files={files}
            setFile={setFile}
            error={uploadError ? pick(language, uploadError) : ''}
            aiConsent={aiConsent}
            setAiConsent={setAiConsent}
            manualKind={manualKind}
            setManualKind={chooseKind}
            onAnalyse={() => startPreparation('ai')}
            onManual={() => startPreparation('local')}
            onStartCase={startCase}
          />
        )}
        {stage === 'processing' && <ProcessingScreen mode={processingMode} language={language} />}
        {stage === 'review' && review && (
          <ReviewScreen
            {...review}
            language={language}
            selectedKey={selectedKey}
            notice={notice ? pick(language, notice) : ''}
            files={files}
            onSelect={setSelectedKey}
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
            language={language}
            assessment={assessment}
            onReview={inspect}
          />
        )}
      </Shell>
      <HowItWorksDrawer
        guideText={spokenGuide}
        open={guideOpen}
        language={language}
        onClose={() => setGuideOpen(false)}
      />
      <ConfirmDialog
        open={!!pending}
        title={
          changing
            ? t(language, 'Replace these details?', 'ये विवरण बदलें?')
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
          changing ? t(language, 'Replace details', 'विवरण बदलें') : t(language, 'Delete case', 'केस मिटाएँ')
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
