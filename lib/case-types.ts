import type { Bilingual } from './i18n.ts';

export type CaseKind = 'wrong-vehicle' | 'ambiguous-photo' | 'duplicate-event' | 'manual';
export type Outcome = 'supported' | 'review' | 'unable' | 'none';
export type FactSource = 'challan' | 'photo' | 'vehicle' | 'second-challan' | 'user';

export interface CaseFact {
  key: string;
  label: Bilingual;
  value: string;
  source: FactSource;
  sourceLabel: Bilingual;
  clarity: 'unreviewed' | 'clear' | 'unclear';
  decisive?: boolean;
  alternatives?: { value: string }[];
  help: Bilingual;
}

export interface DemoCase {
  entryMethod?: ManualCaseSource;
  id: string;
  kind: CaseKind;
  title: Bilingual;
  shortTitle: Bilingual;
  story: Bilingual;
  issueDate: string;
  jurisdiction: Bilingual;
  challanNumber: string;
  amount: string;
  offence: Bilingual;
  occurredAt: string;
  location: Bilingual;
  facts: CaseFact[];
  documentNames: string[];
  synthetic: boolean;
}

export interface Finding {
  id: string;
  title: Bilingual;
  neutralClaim: Bilingual;
  rule: string;
  anchors: string[];
  limitations: Bilingual[];
  packetEligible: boolean;
}

export interface CounterCheck {
  label: Bilingual;
  result: 'resolved' | 'unresolved' | 'not-applicable';
  explanation: Bilingual;
}

export interface Assessment {
  outcome: Outcome;
  eyebrow: Bilingual;
  headline: Bilingual;
  explanation: Bilingual;
  findings: Finding[];
  counterChecks: CounterCheck[];
  nextBestEvidence?: Bilingual;
}

export type ManualCaseKind = 'wrong-vehicle' | 'duplicate-event';
export type ManualCaseSource = 'manual' | 'ai';

export interface ManualCaseInput {
  challanNumber?: string | null;
  issueDate?: string | null;
  recordPlate?: string | null;
  photoPlate?: string | null;
  rcPlate?: string | null;
  photoFamily?: string | null;
  rcFamily?: string | null;
  occurredAt?: string | null;
  location?: string | null;
  offence?: string | null;
  amount?: string | null;
}

export const plateKeys: readonly string[] = ['recordPlate', 'photoPlate', 'rcPlate'];
export const classKeys: readonly string[] = ['photoFamily', 'rcFamily'];
export const duplicateKeys: readonly string[] = [
  'challanA',
  'challanB',
  'captureA',
  'captureB',
  'eventA',
  'eventB',
];
