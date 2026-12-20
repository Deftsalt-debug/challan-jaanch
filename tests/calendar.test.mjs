import assert from 'node:assert/strict';
import test from 'node:test';
import { canExportFollowUp, estimateFor, followUpCalendar, followUpTitle } from '../lib/calendar.ts';
import { deadlineFor, indiaDate } from '../lib/cases.ts';

const beforeMidnight = new Date('2026-01-20T18:29:59.999Z');
const midnight = new Date('2026-01-20T18:30:00.000Z');

test('the date tool follows the same publication cutoff and India day as the main case', () => {
  assert.deepEqual(estimateFor('', midnight), { status: 'missing' });
  assert.deepEqual(estimateFor('2026-01-20', midnight), { status: 'earlier' });
  assert.deepEqual(estimateFor('2026-01-21', beforeMidnight), { status: 'future' });
  assert.deepEqual(estimateFor('2026-01-21', midnight), deadlineFor({ issueDate: '2026-01-21' }, midnight));
  assert.deepEqual(estimateFor('2026-01-21', midnight), { status: 'open', daysLeft: 45, date: '2026-03-07' });
  assert.deepEqual(estimateFor('2026-01-22', midnight), { status: 'future' });
});

test('a missing, invalid or unsupported date cannot leak an estimated date', () => {
  for (const invalid of [
    ' ',
    '2026-02-29',
    '2026-2-03',
    '2026-04-31',
    '0000-01-01',
    '2026-01-21T00:00:00Z',
  ]) {
    assert.deepEqual(estimateFor(invalid, midnight), { status: 'invalid' }, invalid);
  }
  for (const unsupported of ['', '2026-01-20', '9999-12-31']) {
    assert.equal('date' in estimateFor(unsupported, midnight), false);
  }
});

test('the estimate crosses year and leap-day boundaries and describes only its own status', () => {
  const issue = '2026-12-20';
  assert.equal(estimateFor(issue, new Date('2026-12-20T01:00Z')).date, '2027-02-03');
  assert.deepEqual(estimateFor(issue, new Date('2027-02-02T18:30Z')), {
    status: 'today',
    daysLeft: 0,
    date: '2027-02-03',
  });
  assert.deepEqual(estimateFor(issue, new Date('2027-02-03T18:30Z')), {
    status: 'passed',
    daysLeft: -1,
    date: '2027-02-03',
  });
  assert.equal(estimateFor('2028-01-15', new Date('2028-01-19T00:00Z')).date, '2028-02-29');
});

test('the calendar requires a separate explicit day and rechecks it at Indian midnight', () => {
  assert.equal(canExportFollowUp('2026-01-20', beforeMidnight), true);
  assert.equal(canExportFollowUp('2026-01-20', midnight), false);
  for (const date of [
    undefined,
    null,
    '',
    '2026-01-20',
    '2026-04-31',
    '2026-01-21\r\nSUMMARY:wrong',
    '20260121',
  ]) {
    assert.equal(canExportFollowUp(date, midnight), false);
    assert.throws(() => followUpCalendar(date, 'en', midnight), RangeError);
  }
  assert.equal(canExportFollowUp(indiaDate(midnight), midnight), true);
  assert.equal(canExportFollowUp('2032-02-29', midnight), true);
});

function unfold(text) {
  return text.replaceAll('\r\n ', '').split('\r\n').slice(0, -1);
}

test('one all-day event uses the chosen day and an exclusive end, regardless of the system time zone', () => {
  for (const [start, end] of [
    ['2026-01-21', '20260122'],
    ['2026-12-31', '20270101'],
    ['2028-02-29', '20280301'],
  ]) {
    const lines = unfold(followUpCalendar(start, 'en', midnight));
    assert.deepEqual(
      lines.filter((line) => line.startsWith('BEGIN:')),
      ['BEGIN:VCALENDAR', 'BEGIN:VEVENT'],
    );
    assert.deepEqual(
      lines.filter((line) => line.startsWith('END:')),
      ['END:VEVENT', 'END:VCALENDAR'],
    );
    assert.ok(lines.includes('DTSTART;VALUE=DATE:' + start.replaceAll('-', '')));
    assert.ok(lines.includes('DTEND;VALUE=DATE:' + end));
    assert.ok(lines.includes('DTSTAMP:20260120T183000Z'));
    assert.ok(lines.includes('CLASS:PRIVATE'));
    assert.ok(lines.includes('TRANSP:TRANSPARENT'));
  }
  const finalDay = unfold(followUpCalendar('9999-12-31', 'hi', midnight));
  assert.ok(finalDay.includes('DTSTART;VALUE=DATE:99991231'));
  assert.ok(!finalDay.some((line) => line.startsWith('DTEND')));
});

test('CRLF folding preserves English and Hindi copy within 75 UTF-8 bytes per line', () => {
  for (const language of ['en', 'hi']) {
    const bytes = followUpCalendar('2028-01-01', language, beforeMidnight);
    assert.ok(bytes.endsWith('END:VCALENDAR\r\n'));
    assert.match(bytes, /\r\n /u);
    assert.doesNotMatch(bytes.replaceAll('\r\n', ''), /[\r\n\uFFFD]/u);
    for (const line of bytes.split('\r\n').slice(0, -1)) {
      assert.ok(Buffer.byteLength(line, 'utf8') <= 75, line);
      assert.equal(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(line)), line);
    }
    const lines = unfold(bytes);
    assert.ok(lines.includes('SUMMARY:' + followUpTitle(language)));
    const description = lines.find((line) => line.startsWith('DESCRIPTION:'));
    if (language === 'hi') {
      assert.match(description, /जारी करने वाले विभाग से करें।$/u);
      assert.match(followUpTitle(language), /\p{Script=Devanagari}/u);
    } else assert.match(description, /issuing authority\.$/u);
  }
});

test('a fresh random event UID is the only identifier and the event contains no case or scheduling data', () => {
  const first = followUpCalendar('2028-02-02', 'en', midnight);
  const second = followUpCalendar('2028-02-02', 'en', midnight);
  const uid = (text) => unfold(text).find((line) => line.startsWith('UID:'));
  assert.match(uid(first), /^UID:urn:uuid:[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/iu);
  assert.notEqual(uid(first), uid(second));
  assert.deepEqual(
    unfold(first).map((line) => line.split(/[;:]/u)[0]),
    [
      'BEGIN',
      'VERSION',
      'PRODID',
      'BEGIN',
      'UID',
      'DTSTAMP',
      'DTSTART',
      'DTEND',
      'SUMMARY',
      'DESCRIPTION',
      'CLASS',
      'TRANSP',
      'END',
      'END',
    ],
  );
  assert.doesNotMatch(
    first,
    /ALARM|TRIGGER|RRULE|mailto:|https?:|@|challan|plate|Rule 167|deadline|CJ-LOCAL|ZZ00/iu,
  );
  assert.equal(first.replace(uid(first), ''), second.replace(uid(second), ''));
});
