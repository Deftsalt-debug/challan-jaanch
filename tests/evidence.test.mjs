import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessCase, canConfirm, canMakePacket, cases, cloneCase, deadlineFor,
  indiaDate, maskIdentifier, redactCaseText, ruleClockApplies,
} from '../lib/cases.ts';

function sample(id = 'wrong-vehicle') {
  const record = cloneCase(cases[id]);
  const byKey = Object.fromEntries(record.facts.map(fact => [fact.key, fact]));
  const confirmed = new Set(Object.keys(byKey));
  return { record, byKey, confirmed, assess: () => assessCase(record, confirmed) };
}

test('publication and estimation use the calendar date in India', () => {
  const instant = new Date('2026-01-20T18:29:59.999Z');
  assert.equal(indiaDate(instant), '2026-01-20');
  assert.equal(ruleClockApplies('2026-01-20', instant), false);
  assert.equal(ruleClockApplies('2026-01-21', instant), false);
  const midnight = new Date(instant.getTime() + 1);
  assert.equal(ruleClockApplies('2026-01-21', midnight), true);
  assert.equal(ruleClockApplies('2026-01-22', midnight), false);
  assert.equal(ruleClockApplies('9999-12-31', midnight), false);
  assert.deepEqual(deadlineFor({ issueDate: '2026-01-21' }, midnight), {
    date: '2026-03-07', daysLeft: 45, status: 'open',
  });
});

test('short or padded IDs cannot be reconstructed by removing the bullets', () => {
  for (const id of ['ABC123', 'AX-22-33', '123456789', '   12 34-56    ']) {
    assert.equal(maskIdentifier(id), '••••');
  }
  const { record, byKey } = sample('duplicate-event');
  const original = byKey.challanB.value;
  assert.ok(!redactCaseText(`See ${original}`, record).includes(original));
});

test('no positive assessment from empty, hidden, overlong or separator-only readings', () => {
  for (const input of ['--', '–', '???', 'N/A', 'ZZ\u202e07', 'A'.repeat(200) + '1']) {
    const { byKey, assess } = sample();
    byKey.photoPlate.value = input;
    assert.equal(canConfirm(byKey.photoPlate), false);
    assert.equal(assess().outcome, 'review');
    assert.equal(canMakePacket(assess()), false);
  }
});

test('a damaged record cannot reuse stale confirmation keys', () => {
  for (const damage of ['missing', 'duplicate', 'invalid', 'non-decisive']) {
    const { record, byKey, assess } = sample();
    if (damage === 'missing') record.facts.splice(1, 1);
    if (damage === 'duplicate') record.facts.push(byKey.photoPlate);
    if (damage === 'invalid') byKey.rcFamily.value = 'constructor';
    if (damage === 'non-decisive') byKey.rcFamily.decisive = false;
    assert.equal(assess().outcome, 'review');
  }
});

test('unclear duplicate identifiers never produce a duplicate-event finding', () => {
  const { record, assess } = sample('duplicate-event');
  assert.equal(canMakePacket(assess()), true);
  for (const fact of record.facts) {
    fact.clarity = 'unclear';
    assert.equal(assess().outcome, 'unable');
    assert.deepEqual(assess().findings, []);
    fact.clarity = 'clear';
  }
});

test('matching placeholders do not prove the same time, location and amount', () => {
  const { byKey, assess } = sample('duplicate-event');
  byKey.eventA.value = byKey.eventB.value = 'unknown';
  assert.equal(assess().outcome, 'review');
});

test('a missing common plate is not presented as agreement', () => {
  const { byKey, assess } = sample();
  byKey.rcPlate.value = 'ZZ00CJ1239';
  byKey.rcFamily.value = byKey.photoFamily.value;
  assert.equal(assess().outcome, 'unable');
});

test('a different vehicle record cannot justify a class-only allegation', () => {
  const { byKey, assess } = sample();
  byKey.rcPlate.value = 'ZZ00CJ1239';
  assert.notEqual(byKey.photoFamily.value, byKey.rcFamily.value);
  assert.equal(assess().outcome, 'unable');
  assert.equal(canMakePacket(assess()), false);
});

test('a clear family discrepancy still stands when all three plates agree', () => {
  const { byKey, assess } = sample();
  byKey.photoPlate.value = byKey.rcPlate.value;
  assert.deepEqual(assess().findings.map(finding => finding.id), ['F-CLASS-01']);
  assert.equal(canMakePacket(assess()), true);
});

test('only supported findings individually eligible for a packet can leave review', () => {
  const { assess, confirmed } = sample();
  const assessment = assess();
  assert.equal(canMakePacket(assessment), true);
  assessment.findings[0].packetEligible = false;
  assert.equal(canMakePacket(assessment), false);
  assert.equal(canMakePacket({ ...assessment, findings: [] }), false);
  confirmed.delete('photoPlate');
  assert.equal(canMakePacket(assess()), false);
});
