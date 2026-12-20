import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessCase,
  buildManualCase,
  canConfirm,
  canMakePacket,
  factLimit,
  factProblem,
  identifierProblem,
  maskedClaim,
  plateComparison,
} from '../lib/cases.ts';
import { packetFor, previewFor } from '../lib/packet.ts';

// 18:07:04 on 14 August in India.
const now = new Date('2026-08-14T12:37:04.000Z');
const event = '2026-08-14 · 18:07:04 · CAM-44 · ₹500';
const duplicate = {
  challanA: 'MH112299',
  challanB: 'MH112266',
  captureA: 'IMG-77',
  captureB: 'IMG-77',
  eventA: event,
  eventB: event,
};
const vehicle = {
  recordPlate: 'DL1CA1234',
  photoPlate: 'DL01CA1234',
  rcPlate: 'DL1CA1234',
  photoFamily: 'Passenger car',
  rcFamily: 'Passenger car',
};

function check(fields, clock = now) {
  const caseFile = buildManualCase('eventA' in fields ? 'duplicate-event' : 'wrong-vehicle', {}, []);
  for (const fact of caseFile.facts) {
    fact.value = fields[fact.key];
    fact.clarity = 'clear';
  }
  // Even a stale set containing every confirmation must not authorize bad inputs.
  const confirmed = new Set(caseFile.facts.map((fact) => fact.key));
  const input = { caseFile, confirmed, packetMode: 'official', language: 'en', attested: true };
  const assessment = assessCase(caseFile, confirmed, clock);
  if (!canMakePacket(assessment)) {
    assert.throws(() => previewFor(input, clock));
    assert.throws(() => packetFor(input, clock));
  }
  return { input, assessment };
}

test('an ID label, a mask or an absence statement never establishes a shared capture', () => {
  for (const value of [
    'नहीं है',
    'उपलब्ध नहीं है',
    'नही है',
    'नहीं हैं',
    'कोई आईडी नहीं है',
    'फोटो नहीं है',
    'फ़ोटो नहीं थी',
    'तस्वीर नहीं है',
    'नहीं लिखा है',
    'नहीं पता',
    'दिख नहीं रहा है',
    'कैप्चर आईडी नहीं है',
    'फोटो आई डी',
    'छवि पहचान',
    'कैमरा कोड',
    'No capture ID',
    'Photo ID',
    'NOT SHOWN',
    'No ID available',
    'No ID provided',
    'No photo',
    'No code',
    'No capture ID supplied',
    'Not on challan',
    'Capture ID is missing',
    'IMAGE-ID',
    'capture_id',
    'Image ID not displayed',
    'Photo number',
    'IM-XXXXX',
    'IM-XXX-123',
  ]) {
    assert.ok(identifierProblem(value)?.hi, value);
    const { assessment } = check({ ...duplicate, captureA: value, captureB: value });
    assert.equal(assessment.outcome, 'review', value);
    assert.deepEqual(assessment.findings, []);
  }
  for (const camera of ['Not on challan', 'नहीं पता', 'No code', 'Camera code', 'CAM-XXXXX']) {
    const value = event.replace('CAM-44', camera);
    assert.equal(check({ ...duplicate, eventA: value, eventB: value }).assessment.outcome, 'review', camera);
  }
});

test('pasted English and Hindi headings cannot make a second notice out of the same number', () => {
  for (const value of [
    'Challan No. MH123',
    'CHALLAN NUMBER MH123',
    'चालान नं. MH123',
    'चालान नंबर MH123',
    'चालान नम्बर MH123',
    'चालान संख्या MH123',
    'Challan: MH123',
    'चालान MH123',
    'No. MH123',
    'Notice No: MH123',
    'e-Challan No. MH123',
    'नं. MH123',
  ]) {
    assert.ok(identifierProblem(value), value);
    assert.equal(check({ ...duplicate, challanA: 'MH123', challanB: value }).assessment.outcome, 'review');
  }
  for (const value of ['PHOTO-0814', 'IMAGE-77', 'IM-XX82', 'ABC', 'ABC-१२३', 'NOIDA-42', 'NOTTING-1']) {
    assert.equal(identifierProblem(value), null, value);
    const { assessment } = check({ ...duplicate, captureA: value, captureB: value });
    assert.equal(assessment.outcome, 'supported', value);
  }
});

test('same-day captures respect the Indian clock at minute, second and midnight boundaries', () => {
  for (const [date, time, clock, expected] of [
    ['2026-08-14', '18:07:04', now, true],
    ['2026-08-14', '18:07', now, true],
    ['2026-08-14', '18:07:05', now, false],
    ['2026-08-14', '१८:०७:०५', now, false],
    ['2026-08-14', '18:08', now, false],
    ['2026-08-14', '23:59:59', now, false],
    ['2026-08-13', '23:59:59', now, true],
    ['2026-08-15', '00:00:00', new Date('2026-08-14T18:29:59Z'), false],
    ['2026-08-15', '00:00:00', new Date('2026-08-14T18:30:00Z'), true],
  ]) {
    const value = `${date} · ${time} · CAM-44 · ₹500`;
    const { input, assessment } = check({ ...duplicate, eventA: value, eventB: value }, clock);
    const fact = input.caseFile.facts.find((row) => row.key === 'eventA');
    assert.equal(factProblem(fact, clock) === null, expected, value);
    assert.equal(canMakePacket(assessment), expected, value);
  }
  const { input } = check(duplicate);
  assert.ok(input.caseFile.facts.every(canConfirm));
});

test('a dropped series letter or district digit is not a conflict, with or without district padding', () => {
  for (const [first, second] of [
    ['DL1CA1234', 'DL01C1234'],
    ['DL01CA1234', 'DL1C1234'],
    ['DL1CAB1234', 'DL01CB1234'],
    ['DL01CAB1234', 'DL1C1234'],
    ['DL1CA1234', 'DL011234'],
    ['DL11CA1234', 'DL1CA1234'],
    ['DL-1-CA-1234', 'dl 01 a 1234'],
    ['24BH1234AB', '24BH1234A'],
  ]) {
    for (const [recordPlate, photoPlate] of [
      [first, second],
      [second, first],
    ]) {
      const { assessment } = check({
        ...vehicle,
        recordPlate,
        rcPlate: recordPlate,
        photoPlate,
        rcFamily: 'Bus',
      });
      assert.equal(assessment.outcome, 'unable', `${recordPlate} / ${photoPlate}`);
      assert.deepEqual(assessment.findings, []);
    }
  }
});

test('display alignment and both masked languages reference the same first difference', () => {
  for (const [recordPlate, rcPlate, photoPlate, position] of [
    ['DL1CA1234', 'DL1CA1234', 'DL01CB1234', 6],
    ['DL01CA1234', 'DL1CA1234', 'DL1CB1234', 6],
    ['DL1CA1234', 'DL01CA1234', 'DL01CA1235', 10],
    ['DL1CA1234', 'DL1CA1234', 'DL1CA1235', 9],
    ['24BH1234AB', '24BH1234AB', '24BH1234AC', 10],
  ]) {
    const { input, assessment } = check({ ...vehicle, recordPlate, rcPlate, photoPlate });
    assert.equal(assessment.outcome, 'supported');
    const { differences } = plateComparison(input.caseFile);
    assert.deepEqual(differences, [position - 1]);
    const statement = maskedClaim(assessment.findings[0], input.caseFile);
    assert.ok(statement.en.includes(`position ${position}`));
    assert.ok(statement.hi.includes(`स्थान ${position}`));
    assert.doesNotMatch(JSON.stringify(statement), /DL|24BH|1234/);
  }
});

test('formatting-only differences never turn into highlighted or invented source digits', () => {
  for (const [fields, expected] of [
    [vehicle, ['DL·1CA1234', 'DL01CA1234', 'DL·1CA1234']],
    [
      { ...vehicle, recordPlate: 'DL1CA7', photoPlate: 'DL01CA0007', rcPlate: 'DL1CA07' },
      ['DL·1CA···7', 'DL01CA0007', 'DL·1CA··07'],
    ],
  ]) {
    const { input, assessment } = check(fields);
    assert.equal(assessment.outcome, 'none');
    const { values, differences } = plateComparison(input.caseFile);
    assert.deepEqual(values, expected);
    assert.deepEqual(differences, []);
    assert.deepEqual(
      values.map((mark) => mark.replaceAll('·', '')),
      [fields.recordPlate, fields.photoPlate, fields.rcPlate],
    );
  }
});

test('a shift in the series does not highlight every following digit', () => {
  const droppedLetter = check({ ...vehicle, photoPlate: 'DL01C1234' });
  assert.deepEqual(plateComparison(droppedLetter.input.caseFile).differences, []);
  const different = check({ ...vehicle, photoPlate: 'DL01B1235' });
  const claim = maskedClaim(different.assessment.findings[0], different.input.caseFile);
  assert.match(claim.en, /aligning leading zeros.*length/);
  assert.match(claim.hi, /शून्य.*लंबाई/);
});

test('oversized or unsafe values cannot create a large or misleading plate view', () => {
  for (const photoPlate of ['A'.repeat(16_384), 'ﬃ'.repeat(32), 'DL1CA1234\u202e', 'DL1CA1234\n', '·']) {
    const { input, assessment } = check({ ...vehicle, photoPlate });
    const { values, length, differences } = plateComparison(input.caseFile);
    assert.equal(canMakePacket(assessment), false);
    assert.equal(values[1], '');
    assert.ok(length <= factLimit('photoPlate'));
    assert.deepEqual(differences, []);
  }
});

test('wheel count and goods use can overlap, but an independent plate finding still stands', () => {
  for (const wheels of ['Two-wheeler', 'Three-wheeler']) {
    for (const [photoFamily, rcFamily] of [
      [wheels, 'Goods vehicle'],
      ['Goods vehicle', wheels],
    ]) {
      const fields = { ...vehicle, photoFamily, rcFamily };
      const { assessment } = check(fields);
      assert.equal(assessment.outcome, 'unable');
      assert.deepEqual(assessment.findings, []);
      assert.match(assessment.explanation.en, /goods/);
      assert.match(assessment.explanation.hi, /माल/);
      const otherPlate = check({ ...fields, photoPlate: 'DL01CA1235' });
      const packet = packetFor(otherPlate.input, now);
      assert.deepEqual(
        packet.claims.map((claim) => claim.id),
        ['F-REG-01'],
      );
      assert.deepEqual(
        packet.sourceFacts.map((fact) => fact.key),
        ['recordPlate', 'photoPlate', 'rcPlate'],
      );
    }
  }
  const different = check({ ...vehicle, photoFamily: 'Three-wheeler', rcFamily: 'Bus' });
  assert.deepEqual(
    different.assessment.findings.map((finding) => finding.id),
    ['F-CLASS-01'],
  );
});
