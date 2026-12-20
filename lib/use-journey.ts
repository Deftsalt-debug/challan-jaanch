'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { localId } from './local-id';
import { allowedStage, type Stage } from './workflow';
import type { Assessment } from './cases';

function scrollToStart() {
  // A screen change should never animate through a previous case or leave its fields in view.
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Keep files, facts and approval out of browser history, including across a reload. */
export function useJourney(assessment: Assessment | null, cancel: () => void) {
  const [stage, setStage] = useState<Stage>('home');
  const session = useRef('');
  const onPop = useEffectEvent((event: PopStateEvent) => {
    cancel();
    const previous = event.state?.challan;
    const next = previous?.session === session.current ? allowedStage(previous?.stage, assessment) : 'home';
    if (next !== previous?.stage || previous?.session !== session.current) {
      history.replaceState({ ...history.state, challan: { stage: next, session: session.current } }, '');
    }
    setStage(next);
    scrollToStart();
  });

  useEffect(() => {
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    session.current = localId();
    history.replaceState({ ...history.state, challan: { stage: 'home', session: session.current } }, '');
    scrollToStart();
    const restore = (event: PopStateEvent) => onPop(event);
    window.addEventListener('popstate', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      history.scrollRestoration = previousRestoration;
    };
  }, []);

  function go(next: Stage, fresh = false) {
    if (fresh) session.current = localId();
    const entry = { ...history.state, challan: { stage: next, session: session.current } };
    const from = history.state?.challan?.stage;
    if (from === 'processing' || from === next) history.replaceState(entry, '');
    else history.pushState(entry, '');
    setStage(next);
    scrollToStart();
  }
  return { stage: stage === 'processing' ? stage : allowedStage(stage, assessment), go };
}
