'use client';

import { useEffect, useRef, useState } from 'react';
import { serviceAvailable } from '../lib/case-preparation';
import { type Language, t } from '../lib/i18n';
import { fitsExtractionLimit, type UploadedFiles } from '../lib/uploads';

interface Props {
  language: Language;
  files: UploadedFiles;
  error: string;
  aiConsent: boolean;
  setAiConsent: (allowed: boolean) => void;
  onAnalyse: () => void;
  onManual: () => void;
}

/** Check capability with an empty GET before offering consent. Check again immediately before a POST. */
export function DocumentReader({
  language,
  files,
  error,
  aiConsent,
  setAiConsent,
  onAnalyse,
  onManual,
}: Props) {
  const [availability, setAvailability] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle');
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const validSize = fitsExtractionLimit(files);
  const canRead = !error && !!files.challan && !!files.vehicle && validSize && availability === 'available';
  const update = async (open: boolean) => {
    setAiConsent(false);
    current.current?.abort();
    if (!open) {
      setAvailability('idle');
      return;
    }
    const request = new AbortController();
    current.current = request;
    setAvailability('checking');
    const ok = await serviceAvailable(request.signal).catch(() => false);
    if (!request.signal.aborted) setAvailability(ok ? 'available' : 'unavailable');
  };
  return (
    <details className="disclosure ai-reader" onToggle={(e) => void update(e.currentTarget.open)}>
      <summary>{t(language, 'Read the files with AI', 'AI से फ़ाइलें पढ़वाएँ')}</summary>
      {availability === 'unavailable' ? (
        <>
          <p role="status">
            {t(
              language,
              'AI reading is unavailable here. The availability check sent no files. You can still view the originals and enter the details yourself.',
              'यहाँ AI सुविधा उपलब्ध नहीं है। उपलब्धता जाँचने में कोई फ़ाइल नहीं भेजी गई। आप मूल रिकॉर्ड देखकर ख़ुद विवरण भर सकते हैं।',
            )}
          </p>
          <div className="actions mt-3">
            <button className="btn secondary" onClick={onManual}>
              {t(language, 'Continue manually', 'ख़ुद भरना जारी रखें')}
            </button>
            <button className="text-button" onClick={() => void update(true)}>
              {t(language, 'Check again', 'फिर जाँचें')}
            </button>
          </div>
        </>
      ) : availability !== 'available' ? (
        <p role="status" className="help">
          {t(language, 'Checking availability without sending files…', 'बिना फ़ाइलें भेजे उपलब्धता जाँची जा रही है…')}
        </p>
      ) : (
        <>
          <p className="help">
            {!validSize
              ? t(
                  language,
                  'The files exceed the 10 MB combined limit for AI. Choose smaller copies or enter the details manually.',
                  'फ़ाइलों का कुल आकार AI की 10 MB सीमा से ज़्यादा है। छोटी कॉपी चुनें या ख़ुद विवरण भरें।',
                )
              : t(
                  language,
                  'For a vehicle check, add both the notice and RC. Limit of 10 MB total.',
                  'वाहन की जाँच के लिए चालान और RC दोनों जोड़ें। सभी फ़ाइलें मिलाकर 10 MB तक।',
                )}
          </p>
          <p className="body-copy mt-3">
            {t(
              language,
              'Only filenames are replaced. Cover personal details first. OpenAI may retain data even with response storage off. Confirm the plate, vehicle type, notice number and date yourself.',
              'केवल फ़ाइलों के नाम बदले जाते हैं। पहले निजी जानकारी ढकें। जवाब सहेजना बंद होने पर भी OpenAI डेटा रख सकता है। नंबर प्लेट, वाहन का प्रकार, चालान नंबर और तारीख़ ख़ुद जाँचें।',
            )}
          </p>
          <label className="check-row mt-2" id="ai-consent-note">
            <input
              type="checkbox"
              disabled={!canRead}
              checked={canRead && aiConsent}
              onChange={(e) => setAiConsent(e.target.checked)}
            />
            {t(
              language,
              'Send all selected files through this app to OpenAI for this reading only.',
              'केवल इस बार दस्तावेज़ पढ़ने के लिए सभी चुनी फ़ाइलें इस ऐप के ज़रिए OpenAI को भेजें।',
            )}
          </label>
          <button className="btn secondary mt-1" disabled={!aiConsent || !canRead} onClick={onAnalyse}>
            {t(language, 'Extract observable fields', 'दिख रहे विवरण पढ़ें')}
          </button>
        </>
      )}
    </details>
  );
}
