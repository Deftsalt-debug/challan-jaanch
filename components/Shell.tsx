'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { Language, t } from '../lib/i18n';
import { ThemeChoice, useTheme } from '../lib/use-theme';
import { AudioGuideButton } from './ProductGuide';
import { cx, moveSelection } from './ui';

import type { Stage } from '../lib/workflow';

const stepOrder: Stage[] = ['upload', 'review', 'result', 'packet'];
const stageLabels: Record<string, [string, string]> = {
  upload: ['Details', 'विवरण'],
  review: ['Verify', 'जाँचें'],
  result: ['Result', 'नतीजा'],
  packet: ['Packet', 'पैकेट'],
};

function Progress({
  stage,
  language,
  onStep,
}: {
  stage: Stage;
  language: Language;
  onStep: (step: Stage) => void;
}) {
  const current = Math.max(0, stepOrder.indexOf(stage === 'processing' ? 'upload' : stage));
  return (
    <nav aria-label={t(language, 'Case progress', 'केस की प्रगति')} className="container-x pb-1">
      <ol className="grid grid-cols-4 gap-2">
        {stepOrder.map((step, index) => {
          const state = index < current ? 'done' : index === current ? 'current' : 'todo';
          const label = stageLabels[step][language === 'en' ? 0 : 1];
          const body = (
            <>
              <div
                className={cx(
                  'progress-bar h-1 rounded-full transition-colors',
                  state === 'todo' ? 'bg-line' : 'bg-accent',
                )}
              />
              <div className="mt-2 flex items-center gap-1.5 text-[13px] sm:text-sm">
                <span className={cx('font-semibold', state === 'todo' ? 'text-ink-3' : 'text-ink')}>
                  {index + 1}
                </span>
                <span
                  className={cx(
                    'progress-label truncate',
                    state === 'current'
                      ? 'font-semibold text-ink'
                      : state === 'todo'
                        ? 'text-ink-3'
                        : 'text-ink-2',
                  )}
                >
                  {label}
                </span>
                {state === 'done' && (
                  <span className="text-good" aria-hidden>
                    ✓
                  </span>
                )}
              </div>
            </>
          );
          // Finished steps are a way back; the processing screen is transient, so nothing is clickable during it.
          const clickable = state === 'done' && stage !== 'processing';
          return (
            <li key={step} aria-current={state === 'current' ? 'step' : undefined} className="min-w-0">
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStep(step)}
                  className="progress-step"
                  aria-label={t(
                    language,
                    `Back to step ${index + 1}: ${label}`,
                    `चरण ${index + 1} पर लौटें: ${label}`,
                  )}
                >
                  {body}
                </button>
              ) : (
                <div className="progress-step">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function ThemeControl({ language }: { language: Language }) {
  const [theme, setTheme] = useTheme();
  const options: Array<[ThemeChoice, string]> = [
    ['system', t(language, 'Auto', 'ऑटो')],
    ['light', t(language, 'Light', 'हल्की')],
    ['dark', t(language, 'Dark', 'गहरी')],
  ];
  return (
    <div className="flex items-center gap-3 text-sm text-ink-2">
      <span id="theme-label">{t(language, 'Theme', 'थीम')}</span>
      <div className="segmented" role="radiogroup" aria-labelledby="theme-label">
        {options.map(([value, label], index) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            tabIndex={theme === value ? 0 : -1}
            onClick={() => setTheme(value)}
            onKeyDown={(event) =>
              moveSelection(event, index, options.length, (next) => setTheme(options[next][0]), false)
            }
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Brand({ language, onHome }: { language: Language; onHome: () => void }) {
  return (
    <button
      onClick={onHome}
      className="flex min-w-0 items-center gap-2.5 text-left"
      aria-label={t(language, 'Challan Jaanch home', 'चालान जाँच होम')}
    >
      <svg className="brand-icon" aria-hidden viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="10" fill="var(--accent)" />
        <path
          d="M9 10h22v6a4 4 0 0 0 0 8v6H9v-6a4 4 0 0 0 0-8z"
          stroke="var(--on-accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="m15.8 20.2 3.1 3.1 5.7-6.2"
          stroke="var(--on-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <strong className="brand-title">{t(language, 'Challan Jaanch', 'चालान जाँच')}</strong>
    </button>
  );
}

export function Shell({
  children,
  stage,
  language,
  onLanguage,
  onHome,
  onScam,
  onDelete,
  onHelp,
  onStep,
  guideText,
}: {
  children: ReactNode;
  stage: Stage;
  language: Language;
  onLanguage: () => void;
  onHome: () => void;
  onScam: () => void;
  onDelete: () => void;
  onHelp: () => void;
  onStep: (step: Stage) => void;
  guideText: string;
}) {
  const inCase = stage !== 'home' && stage !== 'scam';
  // Each stage replaces the whole view. Moving focus to it tells screen-reader
  // and keyboard users the page changed, instead of leaving focus on a button
  // that no longer exists.
  const view = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    view.current?.focus({ preventScroll: true });
  }, [stage]);
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-bg text-ink">
      <header className="masthead sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur-md">
        <div className="container-x flex min-h-16 items-center justify-between gap-2 py-3 sm:gap-3">
          <Brand language={language} onHome={onHome} />
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <AudioGuideButton key={guideText} text={guideText} language={language} />
            {inCase && stage !== 'processing' && (
              <button
                onClick={onScam}
                className="btn btn-ghost btn-sm text-bad"
                aria-label={t(language, 'Scam check', 'ठगी जाँच')}
              >
                <span aria-hidden>⚠</span>
                <span className="hidden sm:inline">{t(language, 'Scam check', 'ठगी जाँच')}</span>
                <span className="sm:hidden">{t(language, 'Scam', 'ठगी')}</span>
              </button>
            )}
            <button
              onClick={onHelp}
              className="btn btn-ghost btn-sm guide-trigger"
              aria-label={t(language, 'How it works', 'यह कैसे काम करता है')}
            >
              <span className="sm:hidden" aria-hidden>
                ?
              </span>
              <span className="hidden sm:inline">{t(language, 'How it works', 'कैसे काम करता है')}</span>
            </button>
            <button
              onClick={onLanguage}
              className="btn btn-secondary btn-sm"
              aria-label={language === 'en' ? 'Switch to Hindi' : 'Switch to English'}
              lang={language === 'en' ? 'hi' : 'en'}
            >
              {language === 'en' ? 'हिंदी' : 'English'}
            </button>
          </div>
        </div>
        {inCase && <Progress stage={stage} language={language} onStep={onStep} />}
      </header>

      <div key={stage} ref={view} tabIndex={-1} className="stage-transition">
        {children}
      </div>

      <footer className="border-t border-line">
        <div className="container-x flex flex-col gap-3 py-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          {stage === 'home' ? (
            <>
              <p>
                {t(
                  language,
                  'Independent comparison tool. No government affiliation or legal advice.',
                  'स्वतंत्र जाँच उपकरण। सरकारी सेवा या क़ानूनी सलाह नहीं।',
                )}
              </p>
              <p className="text-ink-3">
                {t(
                  language,
                  'No payment, portal login or filing here.',
                  'यहाँ भुगतान, पोर्टल लॉगिन या शिकायत दर्ज नहीं होती।',
                )}
              </p>
            </>
          ) : (
            <>
              <p>
                {stage === 'scam'
                  ? t(
                      language,
                      'Safety triage only. It cannot authenticate a sender or declare a message safe.',
                      'सिर्फ़ सुरक्षा छँटाई। यह भेजने वाले की पहचान नहीं कर सकता और न संदेश को सुरक्षित घोषित कर सकता है।',
                    )
                  : t(
                      language,
                      'Not a government service or legal adviser. No official submission happens here.',
                      'यह सरकारी सेवा या क़ानूनी सलाहकार नहीं है। यहाँ कोई आधिकारिक आवेदन नहीं होता।',
                    )}
              </p>
              <button
                onClick={onDelete}
                className="touch-target w-fit font-semibold text-bad underline decoration-bad/30 underline-offset-4"
              >
                {stage === 'scam'
                  ? t(language, 'Clear and leave Scam Shield', 'साफ़ करके ठगी ढाल से बाहर जाएँ')
                  : t(language, 'Delete this case from this browser', 'इस ब्राउज़र से यह केस मिटाएँ')}
              </button>
            </>
          )}
        </div>
        <div className="container-x border-t border-line py-5">
          <ThemeControl language={language} />
        </div>
      </footer>
    </main>
  );
}
