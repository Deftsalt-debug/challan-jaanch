import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCase, canMakePacket, cases, cloneCase } from '../lib/cases.ts';
import { guideText } from '../lib/guide-text.ts';
import { nextRoutes } from '../lib/routes.ts';

function result(id, edits = {}) {
  const file = cloneCase(cases[id]);
  for (const fact of file.facts) {
    if (Object.hasOwn(edits, fact.key)) fact.value = edits[fact.key];
  }
  return assessCase(file, new Set(file.facts.map((fact) => fact.key)), new Date('2026-12-01T00:00:00Z'));
}

test('a repeated notice number and different capture IDs have distinct explanations and next checks', () => {
  const same = result('duplicate-event', { challanB: 'demo mh 260814 3001' });
  const different = result('duplicate-event', { captureB: 'OTHER-IMAGE-0238' });
  for (const assessment of [same, different]) {
    assert.equal(assessment.outcome, 'none');
    assert.equal(canMakePacket(assessment), false);
    assert.match(assessment.eyebrow.en, /Repeated capture not established/);
    assert.match(assessment.eyebrow.hi, /कैप्चर की पुष्टि नहीं/);
    assert.doesNotMatch(JSON.stringify(assessment), /no confirmed mismatch|no supported mismatch|बेमेल/iu);
    assert.ok(assessment.nextBestEvidence.en && assessment.nextBestEvidence.hi);
  }
  assert.match(same.headline.en, /same notice number/);
  assert.match(same.headline.hi, /एक ही चालान नंबर/);
  assert.match(different.headline.en, /capture IDs differ/);
  assert.match(different.headline.hi, /कैप्चर आईडी अलग/);
  assert.notDeepEqual(same.nextBestEvidence, different.nextBestEvidence);
});

test('matched captures, missing details and unsuitable record pairs keep neutral follow-up guidance', () => {
  const matched = result('duplicate-event');
  assert.ok(canMakePacket(matched));
  assert.match(matched.explanation.en, /separate offences/);
  assert.match(matched.explanation.hi, /अलग-अलग उल्लंघन/);
  const differentTime = result('duplicate-event', { eventB: '2026-08-14 · 19:00:00 · CJ-CAM-44 · ₹500' });
  assert.equal(differentTime.outcome, 'unable');
  assert.match(differentTime.explanation.en, /times/);
  for (const outcome of ['supported', 'unable', 'none']) {
    const plan = nextRoutes(outcome, null);
    for (const language of ['en', 'hi']) {
      const guidance = [plan.lead[language], guideText('result', language, outcome)].join(' ');
      assert.doesNotMatch(guidance, /mismatch|show a difference|मिला अंतर|रिकॉर्ड में अंतर|बेमेल/iu);
    }
    assert.equal(plan.routes.length, 3);
  }
});

test('matching vehicle entries stay separate from uncertainty about an unreadable photo', () => {
  const match = result('wrong-vehicle', { photoPlate: 'ZZ00CJ0001', photoFamily: 'Passenger car' });
  assert.equal(match.outcome, 'none');
  assert.match(match.headline.en, /plate readings and vehicle types match/);
  assert.match(match.headline.hi, /मेल खाते/);
  assert.match(match.explanation.en, /cannot establish whether/);
  const unclear = result('ambiguous-photo');
  assert.equal(unclear.outcome, 'unable');
  assert.equal(canMakePacket(unclear), false);
  assert.match(unclear.headline.en, /missing or unclear/);
  assert.match(unclear.nextBestEvidence.hi, /मूल/);
  assert.doesNotMatch(unclear.headline.en, /match|differ/iu);
});
