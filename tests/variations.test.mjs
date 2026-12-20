// Deterministic variations of fictional inputs. These checks test decision
// invariants, not the accuracy of real-world evidence or any issuer's process.
import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCase, buildManualCase, canMakePacket, indiaDate } from '../lib/cases.ts';
import { packetFor } from '../lib/packet.ts';
import { estimateFor, followUpCalendar } from '../lib/calendar.ts';

const now = new Date('2026-10-01T12:45:00Z');
const padded = (n, width = 2) => String(n).padStart(width, '0');

function reviewed(kind, fields) {
  const caseFile = buildManualCase(kind, {}, []);
  const confirmed = new Set();
  for (const fact of caseFile.facts) {
    assert.ok(Object.hasOwn(fields, fact.key));
    fact.value = fields[fact.key];
    fact.clarity = 'clear';
    confirmed.add(fact.key);
  }
  return { caseFile, confirmed };
}

function comparison(kind, fields) {
  const { caseFile, confirmed } = reviewed(kind, fields);
  return assessCase(caseFile, confirmed, now);
}

function oneNotice(plate, photo = plate) {
  return {
    recordPlate: plate,
    photoPlate: photo,
    rcPlate: plate,
    photoFamily: 'Passenger car',
    rcFamily: 'Passenger car',
  };
}

function twoNotices(i) {
  const number = 10000 + i;
  const date = '2026-06-' + padded(1 + (i % 27));
  const time = padded(i % 24) + ':' + padded(i % 60) + ':' + padded((i * 7) % 60);
  const log = [date, time, 'CAM-' + number, String(number)];
  const fields = {
    challanA: 'ZZ-A-' + number,
    challanB: 'ZZ-B-' + number,
    captureA: 'IMG-' + number,
    captureB: 'IMG-' + number,
    eventA: log.join(' · '),
    eventB: log.join(' · '),
  };
  return { fields, log };
}

test('256 fictional registrations distinguish changed digits from padding, formatting and each single omission', () => {
  for (let i = 0; i < 256; i++) {
    const area = 1 + (i % 9);
    const series = 'QRS'.slice(0, 1 + (i % 3));
    const serial = String(1000 + ((i * 73) % 8998));
    const original = 'ZZ' + padded(area) + series + serial;
    const equivalent = ['zz', area, series.toLowerCase(), serial].join(i % 2 ? '-' : ' ');
    const same = comparison('wrong-vehicle', oneNotice(original, equivalent));
    assert.equal(same.outcome, 'none', equivalent);
    for (let at = 0; at < original.length; at++) {
      const dropped = original.slice(0, at) + original.slice(at + 1);
      const assessed = comparison('wrong-vehicle', oneNotice(original, dropped));
      assert.equal(canMakePacket(assessed), false, original + ' / ' + dropped);
    }
    const changed = original.slice(0, -1) + ((Number(original.at(-1)) + 1) % 10);
    const different = comparison('wrong-vehicle', oneNotice(original, changed));
    assert.deepEqual(
      different.findings.map((f) => f.id),
      ['F-REG-01'],
    );
    const unrelated = comparison('wrong-vehicle', { ...oneNotice(original, changed), rcPlate: changed });
    assert.equal(canMakePacket(unrelated), false);
  }
});

test('128 paired notices lose eligibility when the identifying details disagree in either direction', () => {
  for (let i = 0; i < 128; i++) {
    const { fields, log } = twoNotices(i);
    assert.equal(canMakePacket(comparison('duplicate-event', fields)), true);
    for (const side of ['A', 'B']) {
      const key = 'event' + side;
      const candidates = ['2026-06-30', log[1].slice(0, 5), 'CAM-00017', String(Number(log[3]) + 1)];
      for (const [index, changed] of candidates.entries()) {
        const altered = [...log];
        altered[index] = changed;
        const result = comparison('duplicate-event', { ...fields, [key]: altered.join(' · ') });
        assert.equal(canMakePacket(result), false, side + ' event detail ' + index);
      }
      const differentCapture = comparison('duplicate-event', {
        ...fields,
        ['capture' + side]: 'IMG-OTHER-70',
      });
      assert.equal(canMakePacket(differentCapture), false);
      const sameNumber = fields['challan' + (side === 'A' ? 'B' : 'A')].toLowerCase().replaceAll('-', ' ');
      const identical = comparison('duplicate-event', { ...fields, ['challan' + side]: sameNumber });
      assert.equal(canMakePacket(identical), false);
    }
  }
});

test('every subset of five and six confirmations is rechecked in both languages, modes and approval states', () => {
  for (const [kind, fields] of [
    ['wrong-vehicle', oneNotice('ZZ01QR1024', 'ZZ01QR1034')],
    ['duplicate-event', twoNotices(10).fields],
  ]) {
    const { caseFile, confirmed } = reviewed(kind, fields);
    const keys = [...confirmed];
    const all = (1 << keys.length) - 1;
    for (let subset = 0; subset <= all; subset++) {
      const selected = new Set(keys.filter((_, i) => Boolean(subset & (1 << i))));
      assert.equal(canMakePacket(assessCase(caseFile, selected, now)), subset === all);
      for (const language of ['en', 'hi'])
        for (const packetMode of ['redacted', 'official'])
          for (const attested of [false, true]) {
            const request = { caseFile, confirmed: selected, language, packetMode, attested };
            if (subset === all && attested) assert.doesNotThrow(() => packetFor(request, now));
            else assert.throws(() => packetFor(request, now), /Review and confirm/);
          }
    }
  }
});

test('Indian midnight, the date estimate and exclusive calendar ends agree over 3,653 civil days', () => {
  const day = 86_400_000;
  const start = Date.UTC(2026, 0, 21);
  const at = (ms) => new Date(ms).toISOString().slice(0, 10);
  const dateOnly = (ms) => at(ms).replaceAll('-', '');
  for (let i = 0; i < 3653; i++) {
    const time = start + i * day;
    const issue = at(time);
    const midnight = new Date(time - 330 * 60_000);
    assert.equal(indiaDate(midnight), issue);
    assert.equal(indiaDate(new Date(+midnight - 1)), at(time - day));
    assert.equal(estimateFor(issue, midnight).date, at(time + 45 * day));
    if (i % 31 === 0 || issue.endsWith('02-29') || issue.endsWith('12-31')) {
      for (const language of ['en', 'hi']) {
        const ics = followUpCalendar(issue, language, midnight).split('\r\n');
        assert.ok(ics.includes('DTSTART;VALUE=DATE:' + dateOnly(time)));
        assert.ok(ics.includes('DTEND;VALUE=DATE:' + dateOnly(time + day)));
      }
    }
  }
});
