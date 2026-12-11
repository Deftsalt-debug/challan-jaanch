'use client';

import { lazy, Suspense, useState } from 'react';
import { type Language, t } from '../lib/i18n';

const PaymentChecklist = lazy(() => import('./PaymentChecklist'));

export function PaymentHelp({ language }: { language: Language }) {
  // Keep selections intact if the reader collapses and reopens the checklist.
  const [requested, setRequested] = useState(false);
  return (
    <details onToggle={event => { if (event.currentTarget.open) setRequested(true); }} className="card payment-help mt-5 p-5 sm:p-6">
      <summary className="cursor-pointer text-base font-semibold text-accent">
        {t(language, 'Already paid? Missing receipt or still showing pending?', 'भुगतान कर चुके हैं? रसीद नहीं मिली या अब भी बाकी दिखता है?')}
      </summary>
      {requested && (
        <Suspense fallback={<p role="status">{t(language, 'Loading checklist…', 'सूची खुल रही है…')}</p>}>
          <PaymentChecklist language={language} />
        </Suspense>
      )}
    </details>
  );
}
