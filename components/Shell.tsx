'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { ticketPath, tickPath } from '../lib/brand';
import { t, type Language } from '../lib/i18n';
import { useTheme, type ThemeChoice } from '../lib/use-theme';
import type { Stage } from '../lib/workflow';
import { Icon } from './Icon';
import { moveSelection } from './ui';

const steps = ['upload', 'review', 'result', 'packet'] as const;

function Progress({
  language,
  stage,
  onStep,
}: {
  language: Language;
  stage: Stage;
  onStep: (target: Stage) => void;
}) {
  const labels =
    language === 'hi' ? ['रिकॉर्ड', 'पुष्टि', 'नतीजा', 'सार'] : ['Records', 'Review', 'Result', 'Export'];
  const current = steps.findIndex((s) => s === (stage === 'processing' ? 'upload' : stage));
  if (current < 0) return null;
  return (
    <nav className="case-progress" aria-label={t(language, 'Comparison steps', 'तुलना के चरण')}>
      <ol className="frame">
        {steps.map((target, i) => (
          <li key={target} aria-current={current === i ? 'step' : undefined}>
            {i < current ? (
              <button
                onClick={() => onStep(target)}
                aria-label={t(language, 'Back to ', 'वापस ') + labels[i]}
              >
                <span>
                  <Icon name="check" size={15} />
                </span>
                {labels[i]}
              </button>
            ) : (
              <div>
                <span>{i + 1}</span>
                {labels[i]}
              </div>
            )}
          </li>
        ))}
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
    <div className="theme-control">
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
      className="brand"
      aria-label={t(language, 'Challan Jaanch home', 'चालान जाँच होम')}
    >
      <svg aria-hidden viewBox="0 0 42 40" width="42" height="40" fill="none">
        <g transform="rotate(-7 21 20)">
          <path d={ticketPath} fill="currentColor" />
          <path
            d={tickPath}
            stroke="var(--on-accent)"
            strokeWidth="3.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <strong>{t(language, 'Challan Jaanch', 'चालान जाँच')}</strong>
    </button>
  );
}

interface ShellProps {
  children: ReactNode;
  stage: Stage;
  language: Language;
  onLanguage: () => void;
  onHome: () => void;
  onServices: () => void;
  onDelete: () => void;
  onHelp: () => void;
  onStep: (step: Stage) => void;
}

export function Shell({
  children,
  stage,
  language,
  onLanguage,
  onHome,
  onServices,
  onDelete,
  onHelp,
  onStep,
}: ShellProps) {
  const view = useRef<HTMLElement>(null);
  const lastStage = useRef(stage);
  useLayoutEffect(() => {
    const main = view.current;
    if (lastStage.current !== stage && main && !main.contains(document.activeElement)) {
      main.focus({ preventScroll: true });
    }
    lastStage.current = stage;
  }, [stage]);
  const inCase = stage !== 'home' && stage !== 'scam' && stage !== 'payment';
  const unavailable = stage === 'processing';
  return (
    <div className="app-shell">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          view.current?.focus();
          view.current?.scrollIntoView({ block: 'start' });
        }}
      >
        {t(language, 'Skip to main content', 'मुख्य सामग्री पर जाएँ')}
      </a>
      <header className="masthead">
        <div className="frame mast-inner">
          <Brand language={language} onHome={onHome} />
          <nav className="nav-actions" aria-label={t(language, 'Tools', 'सुविधाएँ')}>
            <button
              onClick={() => onStep('scam')}
              disabled={unavailable}
              aria-label={
                inCase ? t(language, 'Scam check', 'ठगी जाँच') : t(language, 'Check a message', 'संदेश जाँचें')
              }
              aria-current={stage === 'scam' ? 'page' : undefined}
            >
              <Icon name="message" />
              {inCase ? t(language, 'Scam check', 'ठगी जाँच') : t(language, 'Check a message', 'संदेश जाँचें')}
            </button>
            <button
              onClick={() => onStep('payment')}
              aria-current={stage === 'payment' ? 'page' : undefined}
              disabled={unavailable}
            >
              <Icon name="receipt" />
              {t(language, 'Payment help', 'भुगतान सहायता')}
            </button>
            <button onClick={onServices} disabled={unavailable}>
              <Icon name="bank" />
              {t(language, 'Official links', 'सरकारी लिंक')}
            </button>
          </nav>
          <div className="mast-controls">
            <button onClick={onHelp} aria-label={t(language, 'How it works', 'यह कैसे काम करता है')}>
              <Icon name="help" />
              <span>{t(language, 'How it works', 'मदद')}</span>
            </button>
            <button
              className="language"
              onClick={onLanguage}
              aria-label={language === 'en' ? 'Switch to Hindi' : 'Switch to English'}
              lang={language === 'en' ? 'hi' : 'en'}
            >
              <Icon name="language" />
              {language === 'en' ? 'हिन्दी' : 'English'}
            </button>
          </div>
        </div>
        <Progress stage={stage} language={language} onStep={onStep} />
      </header>
      <main id="main-content" key={stage} ref={view} tabIndex={-1} className="stage-transition">
        {children}
      </main>
      <footer className="site-foot">
        <div className="frame foot-inner">
          <div>
            <p>
              {t(
                language,
                'An independent tool. No government affiliation or legal advice.',
                'स्वतंत्र सेवा। इसका सरकार से कोई संबंध नहीं है। यह क़ानूनी सलाह नहीं देती।',
              )}
            </p>
            <p>
              {t(
                language,
                'We can’t file a complaint, take payment or verify a sender.',
                'हम शिकायत दर्ज नहीं करते, भुगतान नहीं लेते और संदेश भेजने वाले की पहचान की पुष्टि नहीं कर सकते।',
              )}
            </p>
          </div>
          {inCase && (
            <button className="text-button delete" onClick={onDelete}>
              <Icon name="delete" size={18} />
              {t(language, 'Delete this case', 'यह केस मिटाएँ')}
            </button>
          )}
          <ThemeControl language={language} />
        </div>
      </footer>
    </div>
  );
}
