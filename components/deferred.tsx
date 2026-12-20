'use client';

import { createElement, useEffect, useState, type FunctionComponent } from 'react';
import { t, type Language } from '../lib/i18n';
import { DialogHeader, Modal } from './Modal';

type Screen = { language: Language; onClose?: () => void };

function Waiting({ language, onClose }: Screen) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!onClose) return;
    // Avoid a second dialog flash on a fast load. A stalled tool can always
    // be dismissed without navigating away from the underlying form.
    const timer = window.setTimeout(() => setSlow(true), 650);
    return () => window.clearTimeout(timer);
  }, [onClose]);
  const opening = t(language, 'Opening tool…', 'टूल खुल रहा है…');
  if (!onClose)
    return (
      <p className="frame py-8" role="status">
        {opening}
      </p>
    );
  if (!slow)
    return (
      <p className="sr-only" role="status">
        {opening}
      </p>
    );
  return (
    <Modal open onClose={onClose} labelledBy="loading-title">
      <div className="dialog-body">
        <h2 id="loading-title" className="h2">
          {opening}
        </h2>
        <button className="btn secondary mt-4" data-autofocus onClick={onClose}>
          {t(language, 'Cancel', 'रद्द करें')}
        </button>
      </div>
    </Modal>
  );
}

/**
 * Ask for the module once, even when it exports several screens. Some browsers
 * remember a failed module request until a full reload. Avoid starting one
 * during a known outage, while still letting a loaded module work offline.
 */
export function onDemand<T>(load: () => Promise<T>) {
  let cached: Promise<T> | undefined;
  return () => {
    if (cached) return cached;
    if (typeof navigator !== 'undefined' && navigator.onLine === false)
      return Promise.reject(new Error('Offline'));
    cached = load().catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
    return cached;
  };
}

/**
 * Cache only the module promise. Never put props, files or case state in it.
 * An import rejection must stay inside its own screen. Propagating it to the
 * route boundary would unmount the whole in-memory review. Rendering errors
 * still reach that boundary.
 */
export function deferred<P extends Screen>(load: () => Promise<FunctionComponent<P>>) {
  type Ready = { view: FunctionComponent<P> };
  // Only completed components are reusable. Failed or abandoned requests
  // belong to a single mounted view, even if navigation wins the race.
  let ready: Ready | undefined;

  return function Deferred(props: P) {
    const { language, onClose } = props;
    const [state, setState] = useState<Ready | 'pending' | 'failed' | 'retrying' | 'repeated'>(
      () => ready ?? 'pending',
    );
    useEffect(() => {
      if (state !== 'pending' && state !== 'retrying') return;
      let active = true;
      load().then(
        (view) => {
          ready = { view };
          if (active) setState(ready);
        },
        () => {
          if (active) setState(state === 'retrying' ? 'repeated' : 'failed');
        },
      );
      return () => {
        active = false;
      };
    }, [state]);
    if (typeof state === 'object') return createElement(state.view, props);
    const opening = t(language, 'Opening tool…', 'टूल खुल रहा है…');
    if (state === 'pending') return <Waiting language={language} onClose={onClose} />;
    const busy = state === 'retrying';
    const title = t(language, 'This tool couldn’t load', 'यह सुविधा लोड नहीं हो सकी');
    const actions = (
      <>
        <p className="lede" role="status" aria-atomic="true">
          {busy
            ? opening
            : state === 'repeated'
              ? t(
                  language,
                  'This browser may need a page reload. Go back to keep working. Reload only when you’re ready to clear this tab’s case.',
                  'इस सुविधा के लिए पेज फिर से लोड करना पड़ सकता है। काम जारी रखने के लिए वापस जाएँ। पेज तभी लोड करें जब आप इस टैब का केस मिटाने के लिए तैयार हों।',
                )
              : t(
                  language,
                  'Check your connection and try again. Any case you started stays in this tab. Reloading the page clears it.',
                  'इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें। आपका केस इसी टैब में है। पेज फिर से लोड करने पर केस मिट जाएगा।',
                )}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="btn primary"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) return;
              // On a page retry the stage is unchanged, so the shell will not
              // refocus main when this button is replaced. Dialogs manage focus.
              if (!onClose) event.currentTarget.closest('main')?.focus({ preventScroll: true });
              setState('retrying');
            }}
          >
            {t(language, 'Try again', 'फिर कोशिश करें')}
          </button>
          <button className="btn secondary" onClick={onClose ?? (() => window.history.back())}>
            {onClose ? t(language, 'Keep working', 'काम जारी रखें') : t(language, 'Go back', 'वापस जाएँ')}
          </button>
        </div>
      </>
    );
    if (onClose) {
      return (
        <Modal open onClose={onClose} labelledBy="tool-issue">
          <DialogHeader
            title={title}
            id="tool-issue"
            onClose={onClose}
            closeLabel={t(language, 'Close', 'बंद करें')}
          />
          <div className="dialog-body">{actions}</div>
        </Modal>
      );
    }
    return (
      <section className="frame workspace">
        <h1 className="h1 mb-3">{title}</h1>
        {actions}
      </section>
    );
  };
}
