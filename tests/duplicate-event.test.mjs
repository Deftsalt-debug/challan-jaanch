import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCase, canConfirm, canMakePacket, cases, cloneCase } from '../lib/cases.ts';
import { packetFor } from '../lib/packet.ts';

function pair(first, second = first) {
  const caseFile = cloneCase(cases['duplicate-event']);
  const byKey = Object.fromEntries(caseFile.facts.map(fact => [fact.key, fact]));
  byKey.eventA.value = first;
  byKey.eventB.value = second;
  const confirmed = new Set(Object.keys(byKey));
  return { caseFile, confirmed, byKey, assessment: assessCase(caseFile, confirmed) };
}

test('incomplete fingerprints cannot be confirmed or exported, even if both entries match', () => {
  for (const event of [
    '18:07 · CAM-44', '18:07 · INR 500', '18:07 · · ₹500', '18:07 · CAM-44 · ',
    '18:07 · unknown · ₹500', '18:07 · CAM-44 · CAM-45', '18:07 · INR 500 · ₹500',
    'CAM-44 · ₹500', '24:80 · CAM-44 · ₹500', '18:07 · CAM-44 · ₹5,0',
    '18:07 · 1,500', '18:07 | १,५००', '18:07, 1,500', '18:07, 1,25,000',
    '18:07 · 18:07 · ₹500', '18:07 · Unknown? · ₹500', '18:07 · not available · ₹500',
    '18:07 · अनुपलब्ध · ₹500', '18:07 · N/A · ₹500', '18:07 · -- · ₹500',
    '18:07 · N.A. · ₹500', '18:07 · Not provided · ₹500', '18:07 · Missing · ₹500',
    '18:07 · उपलब्ध नहीं · ₹५००', '18:07 · अज्ञात। · ₹५००', '18:07 · not visible · ₹500',
    '18:07 · not known · ₹500', '18:07 · NIL · ₹500', '18:07 · unavailable · ₹500',
    '18:07 · Camera: N/A · ₹500', '18:07 · No camera · ₹500', '18:07 · कैमरा अज्ञात · ₹500',
    '18:07 · 18 : 07 · ₹500', '18:07 · 500 INR · ₹500', '18:07 · ५०० रुपये · ₹५००',
    '18:07 · Location not provided · ₹500', '18:07 · Camera ID: missing · ₹500',
  ]) {
    const { caseFile, confirmed, byKey, assessment } = pair(event);
    assert.equal(canConfirm(byKey.eventA), false, event);
    assert.equal(assessment.outcome, 'review', event);
    assert.equal(canMakePacket(assessment), false, event);
    assert.throws(() => packetFor({ caseFile, confirmed, attested: true }), /confirm/, event);
  }
  assert.equal(pair('18:07 · CAM-44 · ₹500', '18:07 · CAM-44').assessment.outcome, 'review');
});

test('time, camera and amount must each match independently', () => {
  const first = '18:07:04 · CAM-44 · ₹500';
  for (const second of ['18:07:05 · CAM-44 · ₹500', '18:07:04 · CAM-45 · ₹500', '18:07:04 · CAM-44 · ₹600']) {
    const { assessment } = pair(first, second);
    assert.equal(assessment.outcome, 'none', second);
    assert.equal(canMakePacket(assessment), false, second);
  }
  for (const event of ['18:07, 44, INR 1,000', '18:07 · 44 · 1,500', '18:07 | 44 | ₹1,25,000', '११:०७ · स्थान-३ · ₹५००', '6:07 PM | Road 44 | 500.00']) {
    assert.equal(canMakePacket(pair(event).assessment), true, event);
  }
  assert.equal(canMakePacket(pair(first, '18:07:04·cam-44·₹500').assessment), true);
  assert.equal(canMakePacket(pair(first, '१८:०७:०४ | CAM-४४ | ₹५००').assessment), true);
  assert.equal(canMakePacket(pair(first, '18:07:04 · CAM44 · ₹500').assessment), false);
  assert.equal(canMakePacket(pair('18:07 · NOIDA-3 · ₹500').assessment), true);
});
