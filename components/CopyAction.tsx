'use client';

import { useEffect, useRef, useState } from 'react';
import { type Language, t } from '../lib/i18n';
import { Icon } from './Icon';

type Props = {
  language: Language;
  text: string;
  label: string;
  fallbackLabel: string;
  disabled?: boolean;
  className?: string;
};

// A changed draft or consent creates an independent clipboard attempt.
// A previous browser permission prompt may still be pending at this point.
export function CopyAction(props: Props) {
  return <CopyControl key={JSON.stringify([props.language, props.disabled, props.text])} {...props} />;
}

function CopyControl({ language, text, label, fallbackLabel, disabled, className }: Props) {
  const [state, setState] = useState<'ready' | 'writing' | 'copied' | 'manual'>('ready');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === 'manual') {
      field.current?.focus({ preventScroll: true });
      field.current?.select();
      field.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    if (state === 'copied') {
      const timeout = window.setTimeout(() => setState('ready'), 2400);
      return () => window.clearTimeout(timeout);
    }
  }, [state]);
  async function copy() {
    if (!text.trim() || disabled || state === 'writing') return;
    setState('writing');
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  return (
    <div className="copy-action">
      <button
        type="button"
        className={className ?? 'btn secondary'}
        onClick={copy}
        disabled={disabled || !text.trim()}
        aria-busy={state === 'writing'}
      >
        <Icon name={state === 'copied' ? 'check' : 'copy'} size={18} />
        {label}
      </button>
      <span className="status-text" role="status">
        {state === 'copied' && t(language, 'Copied', 'कॉपी हो गया')}
        {state === 'manual' && t(language, 'Copy the selected text manually.', 'चुना हुआ टेक्स्ट ख़ुद कॉपी करें।')}
      </span>
      {state === 'manual' && (
        <textarea
          ref={field}
          readOnly
          value={text}
          rows={6}
          aria-label={fallbackLabel}
          spellCheck={false}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}
