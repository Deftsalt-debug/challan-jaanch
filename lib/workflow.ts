import {
  canConfirm,
  canMakePacket,
  hasNoticeDetails,
  noticeProblem,
  type Assessment,
  type DemoCase,
} from './cases.ts';

export type Stage = 'home' | 'payment' | 'scam' | 'upload' | 'processing' | 'review' | 'result' | 'packet';
export interface Review {
  caseFile: DemoCase;
  confirmed: Set<string>;
}

export function startReview(caseFile: DemoCase): Review {
  return { caseFile, confirmed: new Set() };
}

export type ReviewAction =
  | { kind: 'value'; key: string; value: string }
  | { kind: 'clarity'; key: string; clear: boolean }
  | { kind: 'confirm'; key: string }
  | { kind: 'detail'; key: 'challanNumber' | 'issueDate'; value: string };

export function changeReview(review: Review, action: ReviewAction): Review {
  const { caseFile } = review;
  const { key } = action;
  if (action.kind === 'detail') {
    const confirmed = new Set(review.confirmed);
    confirmed.delete('notice');
    return { confirmed, caseFile: { ...caseFile, [key]: action.value } };
  }
  if (action.kind === 'confirm' && key === 'notice') {
    if (!hasNoticeDetails(caseFile) || noticeProblem(caseFile)) return review;
    const confirmed = new Set(review.confirmed);
    if (confirmed.has(key)) confirmed.delete(key);
    else confirmed.add(key);
    return { caseFile, confirmed };
  }
  const target = caseFile.facts.find((fact) => fact.key === key);
  if (!target) return review;
  const confirmed = new Set(review.confirmed);
  if (action.kind === 'confirm') {
    if (!canConfirm(target)) return review;
    if (confirmed.has(key)) confirmed.delete(key);
    else confirmed.add(key);
    return { caseFile, confirmed };
  }

  confirmed.delete(key);
  const facts = caseFile.facts.map((fact) => {
    if (fact !== target) return fact;
    if (action.kind === 'clarity')
      return { ...fact, clarity: action.clear ? ('clear' as const) : ('unclear' as const) };
    return {
      ...fact,
      value: action.value,
      clarity: caseFile.synthetic ? fact.clarity : ('unreviewed' as const),
    };
  });
  const challanNumber =
    caseFile.kind === 'duplicate-event'
      ? facts
          .filter((fact) => fact.key === 'challanA' || fact.key === 'challanB')
          .map((fact) => fact.value.trim())
          .filter(Boolean)
          .join(' / ')
      : caseFile.challanNumber;
  return { caseFile: { ...caseFile, facts, challanNumber }, confirmed };
}

/** A history entry is a request to navigate. It never establishes evidence or consent. */
export function allowedStage(requested: unknown, assessment: Assessment | null): Stage {
  switch (requested) {
    case 'home':
    case 'payment':
    case 'scam':
    case 'upload':
      return requested;
    case 'processing':
      return 'upload';
    case 'review':
      return assessment ? 'review' : 'upload';
    case 'result':
    case 'packet':
      if (!assessment) return 'upload';
      if (assessment.outcome === 'review') return 'review';
      if (requested === 'packet' && !canMakePacket(assessment)) return 'result';
      return requested;
    default:
      return 'home';
  }
}
