import { localeTag, type Language } from './i18n.ts';
import { isValidIsoDate } from './evidence-input.ts';

/**
 * CMVR Rule 167 as amended by G.S.R. 48(E) took effect on this date. Challans
 * issued earlier fall under a different clock, so the 45-day estimate is only
 * calculated for issue dates on or after it. Every screen that shows the clock
 * asks this one function rather than repeating the date.
 */
export const RULE_167_EFFECTIVE_FROM = '2026-01-21';
export const RULE_167_WINDOW_DAYS = 45;

/** Asia/Kolkata has a fixed UTC+05:30 offset throughout this rule window. */
export function indiaDateTime(now: Date): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString();
}

export function indiaDate(now = new Date()): string {
  return indiaDateTime(now).slice(0, 10);
}

export function ruleClockApplies(issueDate: string, now = new Date()): boolean {
  return isValidIsoDate(issueDate) && issueDate >= RULE_167_EFFECTIVE_FROM && issueDate <= indiaDate(now);
}

export function addCalendarDays(date: string, days: number): string {
  if (!isValidIsoDate(date)) throw new Error('Expected a valid YYYY-MM-DD calendar date.');
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function formatDate(date: string, language: Language = 'en'): string {
  if (!isValidIsoDate(date)) return language === 'hi' ? 'तारीख़ पुष्ट नहीं' : 'Date not confirmed';
  return new Intl.DateTimeFormat(localeTag[language], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export function deadlineFor(
  caseFile: { issueDate: string },
  today = new Date(),
): { date: string; daysLeft: number; status: 'open' | 'today' | 'passed' } {
  const date = addCalendarDays(caseFile.issueDate, RULE_167_WINDOW_DAYS);
  const deadline = Date.parse(date);
  const now = Date.parse(indiaDate(today));
  const daysLeft = Math.ceil((deadline - now) / 86_400_000);
  return { date, daysLeft, status: daysLeft > 0 ? 'open' : daysLeft === 0 ? 'today' : 'passed' };
}
