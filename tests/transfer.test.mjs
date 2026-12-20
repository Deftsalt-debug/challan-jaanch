import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareCase } from '../lib/case-preparation.ts';
import { MAX_EXTRACTION_BYTES, fitsExtractionLimit, mergeTransmission } from '../lib/uploads.ts';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const image = (role, bytes = png) => new File([bytes], 'fictional-' + role + '.png', { type: 'image/png' });
const files = { challan: image('notice'), vehicle: image('record') };
const extraction = {
  challanNumber: 'TEST-2026-01',
  issueDate: '2026-01-22',
  recordPlate: 'ZZ00CJ0001',
  photoPlate: null,
  rcPlate: 'ZZ00CJ0001',
  photoFamily: 'Two-wheeler',
  rcFamily: 'Passenger car',
};

class FixtureReader {
  async readAsDataURL(file) {
    this.result = 'data:' + file.type + ';base64,' + Buffer.from(await file.arrayBuffer()).toString('base64');
    this.onload();
    this.onloadend();
  }
}

function setup(t, respond, Reader = FixtureReader) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'FileReader');
  Object.defineProperty(globalThis, 'FileReader', { value: Reader, configurable: true });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'FileReader', original);
    else delete globalThis.FileReader;
  });
  const controller = new AbortController();
  const events = [];
  const network = t.mock.method(globalThis, 'fetch', (url, init) => {
    events.push(init.method ?? 'GET');
    return respond(init, controller);
  });
  t.after(() => {
    for (const {
      arguments: [url, init],
    } of network.mock.calls) {
      assert.equal(url, '/api/analyze');
      assert.equal(init.redirect, 'error');
    }
  });
  const options = {
    kind: 'wrong-vehicle',
    files,
    mode: 'ai',
    consent: true,
    signal: controller.signal,
    onDispatch: () => events.push('dispatch'),
  };
  return { options, events, controller };
}

test('manual review keeps the per-file limit even when the entire set exceeds the AI allowance', async (t) => {
  const { options, events } = setup(t, () => assert.fail('No network expected'));
  const bytes = Buffer.alloc(MAX_EXTRACTION_BYTES - png.length);
  png.copy(bytes);
  const exact = { ...files, vehicle: image('large-vehicle', bytes) };
  assert.equal(fitsExtractionLimit(exact), true);
  const over = { ...exact, supporting: image('support') };
  assert.equal(fitsExtractionLimit(over), false);
  const local = await prepareCase({ ...options, files: over, mode: 'local' });
  const blocked = await prepareCase({ ...options, files: over });
  assert.equal(local.transmission, 'none');
  assert.equal(blocked.transmission, 'none');
  assert.equal(Object.keys(local.hashes).length, 3);
  assert.match(local.notice.en, /manual step/);
  assert.match(blocked.notice.en, /10 MB in total/);
  assert.match(blocked.notice.hi, /10 MB/);
  assert.deepEqual(events, []);
});

test('missing consent, incomplete record pairs and duplicate comparison never contact the route', async (t) => {
  const { options, events } = setup(t, () => assert.fail('No network expected'));
  for (const change of [
    { consent: false },
    { consent: 'true' },
    { files: { challan: files.challan } },
    { kind: 'duplicate-event' },
  ]) {
    await assert.rejects(prepareCase({ ...options, ...change }), /Consent/);
  }
  const bad = { ...files, supporting: image('empty', Buffer.alloc(0)) };
  await assert.rejects(prepareCase({ ...options, files: bad }), /Unsupported file/);
  assert.deepEqual(events, []);
});

test('unavailable capacity and a failed local file read stop before dispatch with distinct notices', async (t) => {
  let configured = false;
  class BrokenReader {
    readAsDataURL() {
      this.onerror();
      this.onloadend();
    }
  }
  const { options, events } = setup(t, () => Response.json({ configured }), BrokenReader);
  const unavailable = await prepareCase(options);
  assert.match(unavailable.notice.en, /unavailable/);
  configured = true;
  const unreadable = await prepareCase(options);
  assert.match(unreadable.notice.en, /could not be read/);
  assert.notEqual(unreadable.notice.hi, unavailable.notice.hi);
  assert.equal(unreadable.transmission, 'none');
  assert.deepEqual(events, ['GET', 'GET']);
});

test('only the ordered, generically named files are dispatched and values still require review', async (t) => {
  let sent;
  const { options, events } = setup(t, (init) => {
    if (init.method !== 'POST') return Response.json({ configured: true });
    sent = JSON.parse(init.body);
    return Response.json({ extraction });
  });
  const prepared = await prepareCase({ ...options, files: { supporting: image('support'), ...files } });
  assert.deepEqual(events, ['GET', 'POST', 'dispatch']);
  assert.equal(sent.consent, true);
  assert.deepEqual(
    sent.documents.map(({ role, name }) => [role, name]),
    [
      ['challan', 'challan.png'],
      ['vehicle', 'vehicle.png'],
      ['supporting', 'supporting.png'],
    ],
  );
  assert.doesNotMatch(JSON.stringify(sent), /fictional-|TEST-2026/);
  assert.equal(prepared.transmission, 'openai_completed');
  assert.equal(prepared.caseFile.facts.find((fact) => fact.key === 'photoPlate').value, '');
  assert.ok(prepared.caseFile.facts.every((fact) => fact.clarity === 'unreviewed'));
});

test('completed reading with only missing values does not claim any values were extracted', async (t) => {
  const empty = Object.fromEntries(Object.keys(extraction).map((field) => [field, null]));
  const { options } = setup(t, (init) =>
    init.method === 'POST' ? Response.json({ extraction: empty }) : Response.json({ configured: true }),
  );
  const result = await prepareCase(options);
  assert.equal(result.transmission, 'openai_completed');
  assert.match(result.notice.en, /no readable values/);
  assert.match(result.notice.hi, /कोई मान/);
  assert.equal(result.caseFile.challanNumber, '');
});

test('cancellation at capability check never dispatches', async (t) => {
  const { options, events } = setup(t, (_init, controller) => {
    controller.abort();
    return Response.json({ configured: true });
  });
  await assert.rejects(prepareCase(options), { name: 'AbortError' });
  assert.deepEqual(events, ['GET']);
});

test('cancellation during local file reading never dispatches', async (t) => {
  class InterruptedReader {
    readAsDataURL() {
      controller.abort();
    }
    abort() {
      this.onabort();
      this.onloadend();
    }
  }
  const { options, events, controller } = setup(
    t,
    () => Response.json({ configured: true }),
    InterruptedReader,
  );
  await assert.rejects(prepareCase(options), { name: 'AbortError' });
  assert.deepEqual(events, ['GET']);
});

test('a cancelled POST is recorded before a later local step on the same case', async (t) => {
  const { options, events, controller } = setup(t, (init) => {
    if (init.method !== 'POST') return Response.json({ configured: true });
    return new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
    });
  });
  let history = 'none';
  const onDispatch = () => {
    history = mergeTransmission(history, 'openai_attempted_unconfirmed');
    controller.abort();
  };
  await assert.rejects(prepareCase({ ...options, onDispatch }), { name: 'AbortError' });
  const local = await prepareCase({ ...options, mode: 'local', signal: new AbortController().signal });
  assert.equal(mergeTransmission(history, local.transmission), 'openai_attempted_unconfirmed');
  assert.deepEqual(events, ['GET', 'POST']);
});

test('after dispatch only an explicit application refusal rules out provider contact', async (t) => {
  let reply;
  const { options } = setup(t, (init) => {
    if (init.method !== 'POST') return Response.json({ configured: true });
    return reply();
  });
  reply = () => Response.json({ upstreamAttempted: false }, { status: 413 });
  const declined = await prepareCase(options);
  assert.equal(declined.transmission, 'application_route_only');
  for (const answer of [
    () => Promise.reject(new Error('No response')),
    () => Response.json({ upstreamAttempted: true }, { status: 502 }),
    () => Response.json({ extraction: { ...extraction, location: 'Unexpected' } }),
    () => Response.json({ extraction, code: 'CONTRADICTORY' }),
    () => new Response('Invalid JSON'),
    () => Response.json({ extraction, padding: 'x'.repeat(20 * 1024) }),
  ]) {
    reply = answer;
    const result = await prepareCase(options);
    assert.equal(result.transmission, 'openai_attempted_unconfirmed');
    assert.match(result.notice.en, /may have reached/);
    assert.equal(result.caseFile.challanNumber, '');
  }
});

test('an earlier completed transfer survives retries, local entry and refusals', () => {
  const states = ['none', 'application_route_only', 'openai_attempted_unconfirmed', 'openai_completed'];
  for (const [index, previous] of states.entries()) {
    for (const [otherIndex, next] of states.entries()) {
      assert.equal(mergeTransmission(previous, next), states[Math.max(index, otherIndex)]);
    }
  }
});
