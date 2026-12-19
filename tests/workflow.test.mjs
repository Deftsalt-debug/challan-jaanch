import assert from 'node:assert/strict';
import test from 'node:test';
import { cases, cloneCase, assessCase, buildManualCase } from '../lib/cases.ts';
import { allowedStage, startReview, changeReview } from '../lib/workflow.ts';
import { packetFor, buildManifest, buildBrief } from '../lib/packet.ts';
import { prepareCase } from '../lib/case-preparation.ts';

function complete(id = 'wrong-vehicle') {
  let review = startReview(cloneCase(cases[id]));
  for (const fact of review.caseFile.facts.filter(item => item.decisive)) review = changeReview(review, { kind: 'confirm', key: fact.key });
  return {
    ...review,
    files: {},
    fileHashes: {},
    transmissionState: 'none',
    language: 'en',
    packetMode: 'redacted',
    attested: true,
  };
}

test('stale, absent and transient history entries never authorize a packet', () => {
  assert.equal(allowedStage('packet', null), 'upload');
  assert.equal(allowedStage('processing', null), 'upload');
  assert.equal(allowedStage({ stage: 'packet' }, null), 'home');
  const review = complete();
  const changed = changeReview(review, { kind: 'value', key: 'photoPlate', value: 'ZZ00CJ1234' });
  assert.equal(allowedStage('packet', assessCase(changed.caseFile, changed.confirmed)), 'review');
  assert.equal(allowedStage('result', assessCase(changed.caseFile, changed.confirmed)), 'review');
  const unclear = complete('ambiguous-photo');
  assert.equal(allowedStage('packet', assessCase(unclear.caseFile, unclear.confirmed)), 'result');
});

test('editing a citizen value removes clarity and its confirmation, leaving other checks alone', () => {
  const state = complete();
  state.caseFile.synthetic = false;
  const revised = changeReview(state, { kind: 'value', key: 'recordPlate', value: 'ZZ00CJ1111' });
  assert.equal(revised.confirmed.size, 4);
  assert.equal(state.confirmed.size, 5);
  assert.equal(changeReview(revised, { kind: 'confirm', key: 'recordPlate' }).confirmed.size, 4);
  const clear = changeReview(revised, { kind: 'clarity', key: 'recordPlate', clear: true });
  assert.equal(changeReview(clear, { kind: 'confirm', key: 'recordPlate' }).confirmed.size, 5);
});

test('empty, withdrawn, unconfirmed and unsupported exports are refused at generation', () => {
  for (const state of [
    { ...complete(), attested: false },
    { ...complete(), confirmed: new Set() },
    complete('ambiguous-photo'),
  ]) {
    assert.throws(() => packetFor(state));
    assert.throws(() => buildManifest(state));
  }
});

test('demo manifests explicitly mark all source files as fictional without a hash', () => {
  const data = buildManifest(complete());
  assert.equal(data.mode, 'redacted_share');
  assert.equal(data.files.length, 2);
  for (const file of data.files) {
    assert.equal(file.sha256, null);
    assert.equal(file.sourceRole, 'synthetic_fixture');
    assert.equal(file.included, false);
    assert.equal(file.integrity, 'not_computed_no_source_bytes');
  }
});

test('redacted JSON omits source names, user extensions and linkable hashes. Full mode keeps integrity', () => {
  const input = complete();
  input.caseFile.synthetic = false;
  input.files = { challan: new File(['demo'], 'EXAMPLE-A.PERSONAL', { type: 'application/pdf' }) };
  input.fileHashes = { challan: 'f'.repeat(64) };
  const safe = buildManifest(input);
  assert.equal(safe.files[0].path, 'challan.pdf');
  assert.equal(safe.files[0].sha256, null);
  assert.doesNotMatch(JSON.stringify(safe), /EXAMPLE-A|ZZ00CJ0001|ZZ00CJ0007|PERSONAL|f{64}/);
  const full = buildManifest({ ...input, packetMode: 'official' });
  assert.equal(full.files[0].path, 'EXAMPLE-A.PERSONAL');
  assert.equal(full.files[0].sha256, input.fileHashes.challan);
  assert.equal(full.mode, 'official_handoff');
  assert.match(full.claims[0].neutralStatement, /ZZ00CJ0001/);
});

test('both languages and both duplicate-event sources are preserved', () => {
  const input = complete('duplicate-event');
  input.caseFile.synthetic = false;
  input.files = {
    challan: new File(['A'], 'first.png', { type: 'image/png' }),
    vehicle: new File(['B'], 'second.png', { type: 'image/png' }),
  };
  assert.deepEqual(
    buildManifest(input).files.map((file) => file.sourceRole),
    ['first_challan', 'second_challan'],
  );
  const hi = buildBrief(packetFor({ ...input, language: 'hi' }));
  assert.match(hi, /नागरिक/);
  assert.doesNotMatch(hi, /DEMO-MH|3001 \/ 3002/);
  let review = startReview(buildManualCase('duplicate-event', {}, []));
  review = changeReview(review, { kind: 'value', key: 'challanA', value: 'AA123' });
  review = changeReview(review, { kind: 'value', key: 'challanB', value: 'BB456' });
  assert.equal(review.caseFile.challanNumber, 'AA123 / BB456');
});

test('manual review works with neither files nor network. AI needs two files and explicit consent', async (t) => {
  const network = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected external request');
  });
  const input = {
    files: {},
    kind: 'duplicate-event',
    consent: false,
    mode: 'local',
    signal: new AbortController().signal,
  };
  const ready = await prepareCase(input);
  assert.equal(ready.transmission, 'none');
  assert.equal(ready.caseFile.kind, 'duplicate-event');
  await assert.rejects(prepareCase({ ...input, mode: 'ai' }), /Consent/);
  assert.equal(network.mock.callCount(), 0);
});
