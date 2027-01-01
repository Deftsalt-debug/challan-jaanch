import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessCase,
  buildManualCase,
  canConfirm,
  canMakePacket,
  cases,
  cloneCase,
  factProblem,
  formatEvent,
  identifierProblem,
  maskedClaim,
  parseEvent,
  registrationProblem,
} from '../lib/cases.ts';
import { changeReview, startReview } from '../lib/workflow.ts';

const vehicle = {
  recordPlate: 'ZZ00CJ0001',
  photoPlate: 'ZZ00CJ0007',
  rcPlate: 'ZZ00CJ0001',
  photoFamily: 'Passenger car',
  rcFamily: 'Passenger car',
};
const event = { date: '2026-08-14', time: '18:07:04', camera: 'CJ-CAM-44', amount: '500' };
const notices = {
  challanA: 'CJ-A-0111111',
  challanB: 'CJ-B-0222222',
  captureA: 'IM-98765',
  captureB: 'IM-98765',
  eventA: '2026-08-14 · 18:07:04 · CJ-CAM-44 · ₹500',
  eventB: '2026-08-14 · 18:07:04 · CJ-CAM-44 · ₹500',
};

function check(values, unclear = []) {
  const kind = 'eventA' in values ? 'duplicate-event' : 'wrong-vehicle';
  let review = startReview(buildManualCase(kind, {}, []));
  for (const [key, value] of Object.entries(values)) {
    review = changeReview(review, { kind: 'value', key, value });
    review = changeReview(review, { kind: 'clarity', key, clear: !unclear.includes(key) });
    review = changeReview(review, { kind: 'confirm', key });
  }
  return assessCase(review.caseFile, review.confirmed);
}

test('a missing or partly readable value can be acknowledged without inventing evidence', () => {
  for (const [data, key, value] of [
    [vehicle, 'photoPlate', ''],
    [vehicle, 'photoPlate', '7'],
    [vehicle, 'rcPlate', ''],
    [notices, 'captureB', ''],
    [notices, 'eventA', '18:07 CAM-44'],
    [notices, 'challanA', ''],
  ]) {
    const incomplete = { ...data, [key]: value };
    assert.equal(check(incomplete).outcome, 'review', key);
    const withheld = check(incomplete, [key]);
    assert.equal(withheld.outcome, 'unable', key);
    assert.deepEqual(withheld.findings, []);
    assert.ok(withheld.counterChecks.length > 0);
    assert.ok(withheld.nextBestEvidence.hi);
  }
});

test('obvious fragments, placeholders and hidden characters cannot become plate findings', () => {
  for (const value of [
    '7',
    '0007',
    'ZZ00CJ000',
    'XXXXXX0007',
    'XX00XX0007',
    'ZZ00CJ000Z',
    'ZZ-00-CJ-0000',
    'ZZ00CJ0007\u200b',
    'ZZ00CJ0007\n',
    'ZZ00CJ00*7',
    'ZZ00CJ00007',
    'MHAB1234',
  ]) {
    assert.ok(registrationProblem(value)?.hi, value);
    assert.equal(canMakePacket(check({ ...vehicle, photoPlate: value })), false, value);
  }
});

test('support common registration shapes without certifying the issuing authority', () => {
  for (const value of [
    'DL 1 CA 1234',
    'DL1CAB1234',
    'DL-01-C-1234',
    'MH12AB1234',
    'KA011234',
    '24 BH 1234 A',
    '24-BH-1234-AB',
    'ZZ00CJ0007',
  ]) {
    assert.equal(registrationProblem(value), null, value);
    assert.equal(check({ ...vehicle, photoPlate: value }).outcome, 'supported', value);
  }
  for (const value of ['24 BH 1234', '24BH12345A', '24BH1234ABC', '2BH1234AB', '24BH0000AB']) {
    assert.ok(registrationProblem(value), value);
  }
});

test('leading zero differences and short serials cannot create a contradiction', () => {
  const record = { ...vehicle, recordPlate: 'DL01CA0007', rcPlate: 'DL1CA0007' };
  for (const photoPlate of ['DL-1-CA-0007', 'DL01CA7', 'dl 1 ca 07']) {
    assert.equal(check({ ...record, photoPlate }).outcome, 'none', photoPlate);
  }
  assert.equal(check({ ...record, photoPlate: 'DL01CA123' }).outcome, 'unable');
  assert.equal(check({ ...record, photoPlate: 'DL01CA1234' }).outcome, 'supported');
});

test('a dropped character or series can leave a plausible number but cannot support a claim', () => {
  for (const [record, photo] of [
    ['24BH1234AB', '24BH1234A'],
    ['24BH1234A', '24BH1234AB'],
    ['KA01AB1234', 'KA01A1234'],
    ['KA01AB1234', 'KA011234'],
    ['DL11CAB1234', 'DL1CAB1234'],
    ['KA01AB123', 'KA01AB123'],
  ]) {
    const result = check({
      ...vehicle,
      recordPlate: record,
      rcPlate: record,
      photoPlate: photo,
      rcFamily: 'Bus',
    });
    assert.equal(result.outcome, 'unable', [record, photo].join(' / '));
    assert.equal(canMakePacket(result), false);
  }
});

test('Other, Unknown and ambiguous types never justify a vehicle-family claim', () => {
  for (const value of ['Other', 'Unknown']) {
    for (const key of ['photoFamily', 'rcFamily']) {
      const input = { ...vehicle, [key]: value };
      assert.equal(check({ ...input, photoPlate: vehicle.rcPlate }).outcome, 'unable');
      assert.deepEqual(
        check(input).findings.map((f) => f.id),
        ['F-REG-01'],
      );
    }
  }
  const source = cloneCase(cases['wrong-vehicle']);
  source.facts.find((f) => f.key === 'photoFamily').alternatives = [{ value: 'Passenger car' }];
  const assessment = assessCase(source, new Set(source.facts.map((f) => f.key)));
  assert.deepEqual(
    assessment.findings.map((f) => f.id),
    ['F-REG-01'],
  );
});

test('event fields survive editing, including empty fields and amounts with commas', () => {
  assert.equal(formatEvent(event), notices.eventA);
  for (const fields of [
    event,
    { date: '', time: '', camera: '', amount: '' },
    { ...event, date: '', time: '', camera: 'North ', amount: '1,200.5' },
    { ...event, amount: '' },
    { ...event, time: '18:07', camera: '' },
  ])
    assert.deepEqual(parseEvent(formatEvent(fields)), fields);
  assert.deepEqual(parseEvent('18:07:04 · CJ-CAM-44 · ₹500'), { ...event, date: '' });
});

test('a repeated capture requires a complete, possible date, time, camera code and amount', () => {
  for (const value of [
    '99:77 CAM-44',
    '18:07 CAM-44',
    '18:07 INR 500',
    '18:07:04 · CJ-CAM-44 · ₹500',
    ...[
      { date: '2026-02-30' },
      { date: '9999-01-01' },
      { time: '24:00' },
      { time: '12:60' },
      { time: '15:00:67' },
      { camera: 'N/A' },
      { camera: 'Unknown' },
      { camera: '' },
      { amount: '0' },
      { amount: '500.' },
      { amount: '-1' },
      { amount: '1,00' },
      { amount: '50.003' },
      { amount: '5e2' },
      { amount: 'unknown' },
    ].map((parts) => formatEvent({ ...event, ...parts })),
  ]) {
    const assessment = check({ ...notices, eventA: value, eventB: value });
    assert.equal(assessment.outcome, 'review', value);
    assert.equal(canMakePacket(assessment), false);
  }
});

test('an amount with grouping commas cannot supply a missing camera', () => {
  for (const amount of ['1,500', '1,00,500', '१२,५००.५०', 'INR 1,250.50']) {
    const value = `${event.date},${event.time},${amount}`;
    assert.deepEqual(parseEvent(value), { ...event, camera: '', amount });
    assert.equal(check({ ...notices, eventA: value, eventB: value }).outcome, 'review');
  }
  const missing = '2026-08-14, 18:07:04, 1 ,500';
  assert.equal(check({ ...notices, eventA: missing, eventB: missing }).outcome, 'review');
  const value = `${event.date}, ${event.time}, 44, INR 500`;
  assert.equal(check({ ...notices, eventA: value, eventB: value }).outcome, 'supported');
});

test('two copies of a heading, time or amount are not independent camera evidence', () => {
  for (const camera of [
    'Camera or location code', 'कैमरा या स्थान कोड', 'कैमरे की आईडी', 'कैमरे का कोड',
    '500 INR only', '500 Rs. only', '५०० रुपये मात्र', '500 Rupees', 'Rupees 500', '14/08/2026',
    'Camera number', 'Camera number: N/A', 'Camera No. 500 INR', 'CameraID Missing',
    'CCTV ID', 'CAM ID', 'Location ID', 'Unspecified', 'कैमरा नं.', 'स्थान', 'कैमरा नंबर',
    '18:07', '09:35:12', 'Camera 18:07', '१७ : ३२', 'INR500', 'Rs. 500', '500 INR', '500/-',
    'रुपये ५०० मात्र', '५०० रु.', 'Camera No. 000', 'CCTV X', '2026-08-14',
  ]) {
    const value = formatEvent({ ...event, camera });
    const fact = { ...cases['duplicate-event'].facts.find((f) => f.key === 'eventA'), value };
    assert.ok(factProblem(fact)?.hi, camera);
    assert.equal(check({ ...notices, eventA: value, eventB: value }).outcome, 'review', camera);
  }
  for (const camera of ['44', '०४४', 'NOIDA-3', 'स्थान-३', 'East Gate', 'Camera No. 17',
    'कैमरा नंबर १७', 'CAM-RS-17A', 'CAM-INR-2', 'ID912', 'RS-17', 'RS123A', 'CAM-RS42-A', 'CAM-12:34', 'C-54:15']) {
    const value = formatEvent({ ...event, camera });
    assert.equal(check({ ...notices, eventA: value, eventB: value }).outcome, 'supported', camera);
  }
  const eventA = formatEvent({ ...event, camera: 'Camera No. 17' });
  const eventB = formatEvent({ ...event, camera: '17' });
  assert.equal(canMakePacket(check({ ...notices, eventA, eventB })), false);
});

test('equivalent event formatting agrees while distinct days and differing components do not', () => {
  for (const eventB of [
    '2026-08-14 · 18:07:04  · cj-cam-44 · ₹500.00',
    '2026-08-14, 18:07:04, CJ-CAM-44, INR 500',
    '2026-08-14 | 18:07:04 | CJ-CAM-44 | ५००',
  ])
    assert.equal(check({ ...notices, eventB }).outcome, 'supported', eventB);
  assert.equal(
    check({
      ...notices,
      eventA: formatEvent({ ...event, amount: '1250.50' }),
      eventB: '2026-08-14, 18:07:04, CJ-CAM-44, INR 1,250.50',
    }).outcome,
    'supported',
  );
  for (const parts of [
    { date: '2026-08-13' },
    { time: '18:07' },
    { time: '18:08:04' },
    { camera: 'CJ-CAM-45' },
    { amount: '501' },
  ]) {
    const result = check({ ...notices, eventB: formatEvent({ ...event, ...parts }) });
    assert.equal(canMakePacket(result), false);
    assert.ok(result.counterChecks.length);
  }
});

test('a repeated capture needs distinct notice numbers and independently usable IDs', () => {
  for (const challanB of [
    'cj-a-0111111',
    'CJ A 0111111',
    'CJ.A.0111111',
    'CJ/A/0111111',
    'CJA0111111',
    'CJ-A-०११११११',
  ]) {
    assert.equal(check({ ...notices, challanB }).outcome, 'none', challanB);
  }
  for (const marker of [
    '',
    'N/A',
    'unknown',
    'not available',
    'nil',
    '00',
    'XXXX',
    'अज्ञात',
    'उपलब्ध नहीं',
    'Capture ID',
    'https://example.invalid',
    'IM-999\u034f',
    'IM-999\ufe0f',
  ]) {
    assert.ok(identifierProblem(marker)?.hi, marker);
    assert.equal(check({ ...notices, captureA: marker, captureB: marker }).outcome, 'review');
  }
  for (const repeated of [notices.challanA, event.camera]) {
    assert.equal(canMakePacket(check({ ...notices, captureA: repeated, captureB: repeated })), false);
  }
});

test('a capture after the issue date cannot justify an exact duplicate', () => {
  const record = cloneCase(cases['duplicate-event']);
  record.issueDate = '2026-08-13';
  const result = assessCase(record, new Set(record.facts.map((f) => f.key)));
  assert.equal(result.outcome, 'unable');
  assert.match(result.explanation.en, /after the first notice/iu);
  assert.equal(canMakePacket(result), false);
});

test('masked statements explain an interior difference without exposing either registration', () => {
  const source = cloneCase(cases['wrong-vehicle']);
  source.facts.find((f) => f.key === 'photoPlate').value = 'ZZ00CX0001';
  source.challanNumber = 'a';
  const result = assessCase(source, new Set(source.facts.map((f) => f.key)));
  const claim = maskedClaim(result.findings[0], source);
  assert.match(claim.en, /position 6/i);
  assert.match(claim.hi, /6/u);
  assert.doesNotMatch(JSON.stringify(claim), /ZZ00CJ0001|ZZ00CX0001/);
  const family = maskedClaim(result.findings[1], source);
  assert.equal(family.en, result.findings[1].neutralClaim.en);
});

test('explicit uncertainty cannot override a length or hidden-character guard', () => {
  for (const value of ['7\u202e', 'X'.repeat(200)]) {
    const fact = { ...cases['wrong-vehicle'].facts[1], value, clarity: 'unclear' };
    assert.ok(factProblem(fact));
    assert.equal(canConfirm(fact), false);
  }
});

test('pasted separators in unfinished events stay in their field and never produce matching evidence', () => {
  for (const field of Object.keys(event)) {
    for (const pasted of ['·', '500 · 400', 'A · B · C', '18:07 · CAM-44', 'LOC··2']) {
      const fields = { ...event, [field]: pasted };
      const value = formatEvent(fields);
      assert.deepEqual(parseEvent(value), fields);
      assert.equal(check({ ...notices, eventA: value, eventB: value }).outcome, 'review');
    }
  }
});

test('changing a returned anchor list cannot alter later reviews', () => {
  for (const example of [vehicle, notices]) {
    const assessment = check(example);
    const before = structuredClone(assessment);
    assert.ok(before.findings[0].anchors.length);
    assessment.findings[0].anchors.pop();
    assert.deepEqual(check(example), before);
  }
});
