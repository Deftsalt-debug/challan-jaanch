import { localId } from './local-id.ts';
import { addCalendarDays, deadlineFor, indiaDate, ruleClockApplies } from './notice-dates.ts';
import { isValidIsoDate } from './evidence-input.ts';
import { t, type Language } from './i18n.ts';

type DateEstimate = { status: 'missing' | 'invalid' | 'future' | 'earlier' } | ReturnType<typeof deadlineFor>;

/** Use the same eligibility check and India civil dates as the evidence screens. */
export function estimateFor(issueDate: string, now = new Date()): DateEstimate {
  if (!issueDate) return { status: 'missing' };
  if (!isValidIsoDate(issueDate)) return { status: 'invalid' };
  if (!ruleClockApplies(issueDate, now)) {
    return { status: issueDate > indiaDate(now) ? 'future' : 'earlier' };
  }
  return deadlineFor({ issueDate }, now);
}

export function canExportFollowUp(date: string, now = new Date()): boolean {
  return typeof date === 'string' && isValidIsoDate(date) && date >= indiaDate(now);
}

/** RFC 5545 §3.1 limits each physical line to 75 UTF-8 octets including its continuation space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let width = 0;
  let result = '';
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (width + bytes > 75) {
      result += '\r\n ';
      width = 1;
    }
    result += character;
    width += bytes;
  }
  return result;
}

function escapeText(value: string): string {
  return value.replace(/[\\;,]/gu, (char) => '\\' + char).replace(/\r\n?|\n/gu, '\\n');
}

export function followUpTitle(language: Language) {
  return t(language, 'Check the notice', 'नोटिस की स्थिति जाँचें');
}

/**
 * This export accepts only the chosen calendar day and language. Its random event
 * UID is independent of case data. A DATE start and an exclusive DATE end keep
 * the event on the selected day in any calendar time zone (RFC 5545 §3.6.1).
 */
export function followUpCalendar(date: string, language: Language, now = new Date()): string {
  if (!canExportFollowUp(date, now)) throw new RangeError('Choose today or a later date in India.');
  const stamp = now
    .toISOString()
    .replace(/[-:]/gu, '')
    .replace(/\.\d{3}Z$/u, 'Z');
  const description = t(
    language,
    'Review the original notice and confirm the next steps with the issuing authority.',
    'मूल नोटिस देखें और आगे की प्रक्रिया की पुष्टि जारी करने वाले विभाग से करें।',
  );
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Local Date Check//Personal Follow-up 1.0//EN',
    'BEGIN:VEVENT',
    'UID:urn:uuid:' + localId(),
    'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''),
    // The final representable four-digit year has no expressible next date.
    // A DATE without DTEND or DURATION defaults to one day.
    ...(date === '9999-12-31' ? [] : ['DTEND;VALUE=DATE:' + addCalendarDays(date, 1).replaceAll('-', '')]),
    'SUMMARY:' + escapeText(followUpTitle(language)),
    'DESCRIPTION:' + escapeText(description),
    'CLASS:PRIVATE',
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
