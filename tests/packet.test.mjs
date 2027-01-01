import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { buildManualCase, cases, cloneCase, maskIdentifier } from '../lib/cases.ts';
import { makePdf } from '../lib/evidence-pdf.ts';
import { grievanceFor } from '../lib/grievance.ts';
import { buildBrief, buildManifest, packetFor, previewFor, shownChallanNumber } from '../lib/packet.ts';

const now = new Date('2026-12-01T08:30:00Z');

function ready(id = 'wrong-vehicle', language = 'en', packetMode = 'official') {
  const caseFile = cloneCase(cases[id]);
  const confirmed = new Set(caseFile.facts.filter((fact) => fact.decisive).map((fact) => fact.key));
  return {
    caseFile,
    confirmed,
    language,
    packetMode,
    attested: true,
    files: {},
    fileHashes: {},
    transmissionState: 'none',
  };
}

function setFact(input, key, value) {
  input.caseFile.facts.find((fact) => fact.key === key).value = value;
}

function exported(input) {
  const packet = packetFor(input, now);
  const preview = previewFor({ ...input, attested: false }, now);
  assert.deepEqual(packet, preview);
  return { packet, brief: buildBrief(packet), manifest: buildManifest(input), draft: grievanceFor(packet) };
}

test('a stale confirmation cannot export two copies of a missing camera', () => {
  for (const [language, camera] of [['en', 'Camera Number'], ['hi', '५०० रुपये']]) {
    const request = ready('duplicate-event', language);
    assert.deepEqual(packetFor(request, now).claims.map((c) => c.id), ['F-DUP-01']);
    for (const key of ['eventA', 'eventB']) {
      setFact(request, key, `2026-08-14 · 18:07:04 · ${camera} · ₹500`);
    }
    for (const build of [previewFor, packetFor, buildManifest]) {
      assert.throws(() => build(request, now), /confirm current evidence/);
    }
  }
});

test('a preview needs confirmed evidence, exports also need explicit, current approval', () => {
  for (const attested of [undefined, false, 1, 'true']) {
    const request = { ...ready(), attested };
    assert.equal(previewFor(request).claims.length, 2);
    assert.throws(() => packetFor(request));
    assert.throws(() => buildManifest(request));
  }
  const matching = ready();
  setFact(matching, 'photoPlate', 'ZZ00CJ0001');
  setFact(matching, 'photoFamily', 'Passenger car');
  const noNoticeApproval = ready();
  noNoticeApproval.caseFile.entryMethod = 'ai';
  noNoticeApproval.caseFile.synthetic = false;
  const missingSource = ready('duplicate-event');
  missingSource.confirmed.delete('captureB');
  for (const request of [
    matching,
    ready('ambiguous-photo'),
    noNoticeApproval,
    missingSource,
    { ...ready(), packetMode: 'unknown' },
    { ...ready(), language: 'unknown' },
  ]) {
    for (const build of [previewFor, packetFor, buildManifest]) assert.throws(() => build(request));
  }
});

test('masked registration statements identify a hidden difference without publishing either reading', () => {
  assert.equal(maskIdentifier('ZZ00CJ0001'), maskIdentifier('ZZ00CK0001'));
  for (const language of ['en', 'hi']) {
    const request = ready('wrong-vehicle', language, 'redacted');
    setFact(request, 'photoPlate', 'ZZ00CK0001');
    request.caseFile.documentNames = ['private-registration.pdf', 'owner-data.png'];
    const output = exported(request);
    assert.deepEqual(output.packet.sourceFacts, []);
    assert.equal(output.packet.hasEstimate, false);
    assert.equal('sourceFacts' in output.manifest, false);
    assert.equal('issueDate' in output.manifest, false);
    assert.equal('challanNumber' in output.manifest, false);
    assert.match(output.manifest.claims[0].neutralStatement, /position 6/);
    assert.match(output.manifest.claims[0].neutralStatementHindi, /स्थान 6/);
    assert.match(output.draft, language === 'hi' ? /स्थान 6/ : /position 6/);
    assert.doesNotMatch(
      JSON.stringify(output),
      /ZZ00C|DEMO-MH|2026-08-12|Aug 2026|Sept 2026|private-registration|owner-data/,
    );
  }
});

test('private duplicate packets cite each confirmed source even with a stale summary and reordered inputs', () => {
  for (const language of ['en', 'hi']) {
    const request = ready('duplicate-event', language);
    request.caseFile.challanNumber = 'STALE-NUMBER';
    request.caseFile.facts.reverse();
    setFact(request, 'captureB', 'cj-cam-44-000771');
    setFact(request, 'eventB', '2026-08-14 · 18:07:04 · cj-cam-44 · ₹500.00');
    const { packet, manifest, brief, draft } = exported(request);
    const number = 'DEMO-MH-260814-3001 / DEMO-MH-260814-3002';
    assert.equal(shownChallanNumber(request.caseFile, 'official', language), number);
    assert.equal(packet.number, number);
    assert.equal(manifest.challanNumber, number);
    assert.equal(manifest.issueDate, '2026-08-14');
    assert.equal(manifest.issueDateAppliesTo, 'first_notice');
    assert.deepEqual(manifest.sourceFacts, packet.sourceFacts);
    assert.deepEqual(
      packet.sourceFacts.map((fact) => fact.value),
      [
        'DEMO-MH-260814-3001',
        'DEMO-MH-260814-3002',
        'CJ-CAM-44-000771',
        'cj-cam-44-000771',
        '2026-08-14 · 18:07:04 · CJ-CAM-44 · ₹500',
        '2026-08-14 · 18:07:04 · cj-cam-44 · ₹500.00',
      ],
    );
    for (const { label, value } of packet.sourceFacts) {
      if (language === 'hi') assert.match(label, /\p{Script=Devanagari}/u);
      assert.ok(brief.includes(label) && brief.includes(value));
    }
    assert.doesNotMatch(brief, /STALE|eventA|captureA|challanA/);
    assert.match(brief, language === 'hi' ? /पहले चालान/ : /first notice only/);
    assert.ok(draft.includes(number));
    assert.match(draft, /CJ-CAM-44-000771/);
    assert.match(draft, /18:07:04/);
  }
});

test('masked duplicates with colliding visible suffixes withhold capture metadata and original files', (t) => {
  // The export clock can otherwise coincide with the withheld capture time.
  t.mock.timers.enable({ apis: ['Date'], now: now.getTime() });
  const request = ready('duplicate-event', 'en', 'redacted');
  request.caseFile.synthetic = false;
  request.caseFile.entryMethod = 'manual';
  request.confirmed.add('notice');
  setFact(request, 'challanA', 'JK-FIRST-1000');
  setFact(request, 'challanB', 'JK-SECOND-1000');
  request.files.challan = new File(['demo'], 'OWNER-FIRST.custom', { type: 'application/pdf' });
  request.fileHashes.challan = 'c'.repeat(64);
  const output = exported(request);
  assert.equal(output.manifest.generatedAt, now.toISOString());
  assert.equal(output.packet.number, 'Both numbers withheld');
  assert.match(output.draft, /distinct notice numbers/);
  assert.doesNotMatch(
    JSON.stringify(output),
    /FIRST|SECOND|OWNER|custom|c{64}|CJ-CAM|18:07|₹500|14 Aug|2026-08-14|DEMO-MH/,
  );
  assert.equal(output.manifest.files[0].path, 'first_challan.pdf');
  assert.equal(output.manifest.files[0].sha256, null);
  const full = buildManifest({ ...request, packetMode: 'official' });
  assert.equal(full.files[0].path, 'OWNER-FIRST.custom');
  assert.equal(full.files[0].sha256, 'c'.repeat(64));
});

test('each private finding resolves every cited source exactly once in either language', () => {
  for (const language of ['en', 'hi']) {
    for (const id of ['wrong-vehicle', 'duplicate-event']) {
      const { manifest, draft, packet } = exported(ready(id, language));
      const cited = new Set(manifest.claims.flatMap((claim) => claim.evidenceAnchorIds));
      const keys = manifest.sourceFacts.map((fact) => fact.key);
      assert.equal(keys.length, cited.size);
      assert.deepEqual(new Set(keys), cited);
      assert.match(
        manifest.privacy.omittedFieldsScope,
        language === 'hi' ? /निजी जानकारी/ : /personal details/,
      );
      const reordered = { ...packet, sourceFacts: [...packet.sourceFacts].reverse() };
      assert.equal(grievanceFor(reordered), draft);
      packet.claims[0].anchors.length = 0;
      assert.deepEqual(packetFor(ready(id, language)).sourceFacts, manifest.sourceFacts);
    }
  }
});

test('private registration facts and requests exclude irrelevant or unsupported readings', () => {
  const both = exported(ready('wrong-vehicle', 'hi'));
  assert.deepEqual(
    both.packet.sourceFacts.map(({ value }) => value),
    ['ZZ00CJ0001', 'ZZ00CJ0007', 'ZZ00CJ0001', 'दोपहिया', 'कार'],
  );
  assert.doesNotMatch(both.brief, /Blue|Passenger car|Two-wheeler|rcPlate|photoFamily/);
  const plateOnly = ready();
  setFact(plateOnly, 'photoFamily', 'Unknown');
  const plate = exported(plateOnly);
  assert.equal(plate.packet.sourceFacts.length, 3);
  assert.doesNotMatch(JSON.stringify(plate), /Unknown|Passenger car|Two-wheeler|Blue/);
  const typeOnly = ready();
  setFact(typeOnly, 'photoPlate', 'ZZ00CJ0001');
  const family = exported(typeOnly);
  assert.equal(family.packet.sourceFacts.length, 4);
  assert.deepEqual(
    family.packet.claims.map((claim) => claim.id),
    ['F-CLASS-01'],
  );
  assert.doesNotMatch(family.draft, /photo shows ZZ|registration.*differs/iu);
  assert.throws(() => grievanceFor({ ...family.packet, claims: [] }));
});

test('current entry method and previous transmission remain independent in the manifest', () => {
  const input = {
    recordPlate: 'ZZ00CJ0001',
    photoPlate: 'ZZ00CJ0007',
    rcPlate: 'ZZ00CJ0001',
    photoFamily: 'Two-wheeler',
    rcFamily: 'Passenger car',
    location: 'private location',
    offence: 'unreviewed offence',
    amount: 'unreviewed amount',
  };
  for (const entryMethod of ['manual', 'ai']) {
    const caseFile = buildManualCase('wrong-vehicle', input, [], entryMethod);
    caseFile.facts.forEach((fact) => {
      fact.clarity = 'clear';
    });
    const request = { ...ready(), caseFile, transmissionState: 'openai_completed' };
    const { packet, manifest, brief, draft } = exported(request);
    assert.equal(manifest.entryMethod, entryMethod);
    assert.match(manifest.processing, entryMethod === 'ai' ? /openai_extraction/ : /local_manual/);
    assert.match(manifest.privacy.upstreamTransmission, /selected_files_sent_to_OpenAI/);
    assert.equal(packet.hasEstimate, false);
    assert.doesNotMatch(
      JSON.stringify({ packet, manifest, brief, draft }),
      /unreviewed offence|private location|unreviewed amount/,
    );
    assert.doesNotMatch(draft, /Not confirmed|Do not submit/);
    if (entryMethod === 'manual') {
      for (const [transmissionState, expected] of [
        ['none', /^none$/],
        ['application_route_only', /OpenAI_not_contacted/],
        ['openai_attempted_unconfirmed', /provider_completion_unconfirmed/],
      ]) {
        const data = buildManifest({ ...request, transmissionState });
        assert.equal(data.processing, manifest.processing);
        assert.match(data.privacy.upstreamTransmission, expected);
      }
    }
  }
});

test('grievance drafts stay within 500 UTF-16 units without splitting long IDs', () => {
  for (const language of ['en', 'hi']) {
    for (const packetMode of ['official', 'redacted']) {
      for (const id of ['duplicate-event', 'wrong-vehicle']) {
        const request = ready(id, language, packetMode);
        const first = 'AA' + 'Q'.repeat(94);
        const second = 'BB' + 'P'.repeat(94);
        const capture = 'CC' + 'Y'.repeat(94);
        const camera = 'CAM-' + 'F'.repeat(130);
        if (id === 'duplicate-event') {
          for (const [key, value] of Object.entries({
            challanA: first,
            challanB: second,
            captureA: capture,
            captureB: capture,
            eventA: `2026-08-14 · 18:07:04 · ${camera} · ₹500`,
            eventB: `2026-08-14 · 18:07:04 · ${camera} · ₹500`,
          }))
            setFact(request, key, value);
        } else {
          request.caseFile.challanNumber = first;
        }
        const { draft } = exported(request);
        assert.ok(draft.length <= 500, String(draft.length));
        assert.match(draft, language === 'hi' ? /काल्पनिक.*जमा न करें/ : /Fictional.*Do not submit/);
        assert.match(draft, language === 'hi' ? /कृपया/ : /Please/);
        assert.doesNotMatch(draft, /guaranteed|must cancel|invalid|अमान्य|गारंटी/iu);
        for (const value of [first, second, capture, camera]) {
          if (packetMode === 'redacted') assert.equal(draft.includes(value.slice(0, 8)), false);
          if (draft.includes(value.slice(0, 8))) assert.ok(draft.includes(value));
        }
        if (packetMode === 'official' && id === 'duplicate-event') {
          assert.ok(draft.includes(first) && draft.includes(second));
        }
      }
    }
  }
});

test('each English demo PDF fits one page, uses readable source labels and exposes only the approved fields', async () => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const id of ['wrong-vehicle', 'duplicate-event']) {
    for (const mode of ['official', 'redacted']) {
      const packet = packetFor(ready(id, 'en', mode), now);
      const blob = await makePdf(packet);
      const task = getDocument({
        data: new Uint8Array(await blob.arrayBuffer()),
        standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + '/',
      });
      try {
        const pdf = await task.promise;
        assert.equal(pdf.numPages, 1);
        const page = await pdf.getPage(1);
        const content = await page.getTextContent();
        const text = content.items.map((item) => item.str).join(' ');
        assert.match(text, /Evidence summary/);
        assert.match(text, /Do not submit/);
        assert.match(text, id === 'wrong-vehicle' ? /F-REG-01/ : /F-DUP-01/);
        assert.doesNotMatch(text, /eventA|recordPlate|photoFamily|captureB/);
        assert.deepEqual(await page.getAnnotations(), []);
        assert.ok(!(await pdf.getAttachments()));
        if (mode === 'redacted') {
          assert.doesNotMatch(text, /ZZ00CJ|DEMO-MH|CJ-CAM|18:07|Aug 2026|Sept 2026|INR 500/);
        } else if (id === 'wrong-vehicle') {
          assert.match(text, /DEMO-MH-260812-1001/);
          assert.match(text, /ZZ00CJ0007/);
        } else {
          assert.match(text, /DEMO-MH-260814-3001/);
          assert.match(text, /DEMO-MH-260814-3002/);
          assert.equal(text.match(/CJ-CAM-44-000771/g)?.length, 2);
          assert.equal(text.match(/2026-08-14 · 18:07:04 · CJ-CAM-44 · INR 500/g)?.length, 2);
        }
      } finally {
        await task.destroy();
      }
    }
  }
});
