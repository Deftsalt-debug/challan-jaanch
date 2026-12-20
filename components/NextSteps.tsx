import { nextRoutes } from '../lib/routes';
import { estimateFor } from '../lib/calendar';
import type { Outcome } from '../lib/cases';
import { type Language, pick, t } from '../lib/i18n';
import { Icon } from './Icon';

interface NextStepsProps {
  language: Language;
  outcome: Outcome;
  issueDate: string;
  onPayment: () => void;
}

export function NextSteps({ language, outcome, issueDate, onPayment }: NextStepsProps) {
  const deadline = estimateFor(issueDate);
  const plan = nextRoutes(outcome, 'daysLeft' in deadline ? deadline : null);
  return (
    <section className="routes">
      <h2 className="h2">{t(language, 'Where to follow up', 'आगे कहाँ संपर्क करें')}</h2>
      <p className="body-copy">{pick(language, plan.lead)}</p>
      {plan.routes.map((route) => (
        <details className="disclosure" key={route.id}>
          <summary>{pick(language, route.title)}</summary>
          <p>{pick(language, route.when)}</p>
          <p className="mt-2">{pick(language, route.what)}</p>
          <div className="route-links">
            <a href={route.url} target="_blank" rel="noreferrer">
              {new URL(route.url).hostname} <Icon name="external" size={17} />
            </a>
            {route.secondary && (
              <a target="_blank" rel="noreferrer" href={route.secondary.url}>
                {pick(language, route.secondary.label)} <Icon name="external" size={17} />
              </a>
            )}
          </div>
          <p className="help">{pick(language, route.authority)}</p>
        </details>
      ))}
      <p className="help">{pick(language, plan.caution)}</p>
      <button className="text-button mt-2" onClick={onPayment}>
        <Icon name="receipt" size={18} />
        {t(language, 'Already paid? Check your payment', 'भुगतान कर चुके हैं? उसकी स्थिति जाँचें')}
      </button>
    </section>
  );
}
