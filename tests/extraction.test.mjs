import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { GET, POST } from '../app/api/analyze/route.ts';
import { MAX_BODY_BYTES, readJson } from '../lib/extraction/input.ts';
import { parseExtraction } from '../lib/extraction/provider.ts';
import { MAX_EXTRACTION_BYTES, MAX_FILE_BYTES, fileIssue, roleName, verifiedFile } from '../lib/uploads.ts';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const photo = { type: 'image/png', name: 'fictional-scan.png', data: `data:image/png;base64,${png}` };
const pdf = {
  type: 'application/pdf',
  name: 'fictional-id.pdf',
  data: 'data:application/pdf;base64,' + btoa('%PDF-1.7\n%%EOF'),
};
const fields = {
  challanNumber: 'EXAMPLE',
  issueDate: '2026-04-20',
  recordPlate: 'ZZ00CJ0001',
  photoPlate: null,
  rcPlate: null,
  photoFamily: 'Unknown',
  rcFamily: null,
};
const message = {
  type: 'message',
  role: 'assistant',
  status: 'completed',
  content: [{ type: 'output_text', text: JSON.stringify(fields) }],
};
const originalFetch = globalThis.fetch;
const initialKey = process.env.OPENAI_API_KEY;
const payload = { consent: true, documents: [photo, pdf] };
let calls;
function request(data = payload, headers = {}, signal) {
  return new Request('https://example.test/api/analyze', {
    method: 'POST',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      origin: 'https://example.test',
      ...headers,
    },
    body: JSON.stringify(data),
    signal,
  });
}

beforeEach(() => {
  process.env.OPENAI_API_KEY = 'dummy-key-for-stub';
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return Response.json({ status: 'completed', output: [{ type: 'reasoning' }, message] });
  };
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (initialKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = initialKey;
});

test('file handling recognizes header bytes, generic names and the binary limit', async () => {
  const bytes = Buffer.from(png, 'base64');
  assert.equal(await verifiedFile(new File([bytes], 'id.png', { type: 'image/png' })), true);
  assert.equal(await verifiedFile(new File([bytes], 'id.jpg', { type: 'image/jpeg' })), false);
  assert.equal(fileIssue(new File([], 'blank.jpg', { type: 'image/jpeg' })), 'empty');
  assert.equal(fileIssue({ size: MAX_FILE_BYTES, type: 'image/jpeg' }), null);
  assert.equal(fileIssue({ size: MAX_FILE_BYTES + 1, type: 'image/jpeg' }), 'large');
  assert.equal(roleName('second_challan', 'image/jpeg'), 'second_challan.jpg');
});

test('capability treats whitespace as unconfigured without reading any files', async () => {
  process.env.OPENAI_API_KEY = '   ';
  assert.deepEqual(await (await GET()).json(), { configured: false });
  assert.equal((await POST(request())).status, 503);
  assert.equal(calls.length, 0);
});

test('strict schema, no response storage and no original filename on the provider call', async () => {
  const result = await POST(request());
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  const body = await result.json();
  assert.deepEqual(body.extraction, fields);
  assert.equal(body.responseStoredForRetrieval, false);
  assert.match(body.retentionNotice, /retention/);
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(init.redirect, 'manual');
  assert.doesNotMatch(init.body, /fictional-/);
  const outgoing = JSON.parse(init.body);
  assert.equal(outgoing.store, false);
  assert.equal(outgoing.text.format.strict, true);
  assert.equal(outgoing.input[0].content[2].filename, 'vehicle.pdf');
  assert.deepEqual(outgoing.text.format.schema.required, Object.keys(fields));
  assert.deepEqual(Object.keys(outgoing.text.format.schema.properties), Object.keys(fields));
  assert.equal(outgoing.text.format.schema.additionalProperties, false);
});

test('all three sources have explicit roles and the optional file cannot supply vehicle-record values', async () => {
  const result = await POST(request({ ...payload, documents: [photo, pdf, pdf] }));
  assert.equal(result.status, 200);
  const outgoing = JSON.parse(calls[0].init.body);
  assert.equal(outgoing.input[0].content[3].filename, 'supporting.pdf');
  assert.match(outgoing.instructions, /third document/i);
  assert.match(outgoing.instructions, /only from the second document/i);
  assert.match(outgoing.instructions, /null/i);
});

for (const [name, body, headers, expected] of [
  ['missing consent', { documents: [photo, pdf] }, {}, 403],
  ['string consent', { ...payload, consent: 'yes' }, {}, 403],
  ['foreign origin', payload, { origin: 'https://elsewhere.test' }, 403],
  ['other browser site', payload, { 'sec-fetch-site': 'cross-site' }, 403],
  ['wrong media type', payload, { 'content-type': 'application/json-other' }, 415],
  ['bad length', payload, { 'content-length': '-1' }, 400],
  ['declared size', payload, { 'content-length': String(MAX_BODY_BYTES + 1) }, 413],
  ['invalid base64', { ...payload, documents: [photo, { ...photo, data: photo.data + '!!!!' }] }, {}, 400],
  [
    'mismatched signature',
    { ...payload, documents: [{ ...pdf, data: photo.data.replace('image/png', 'application/pdf') }, photo] },
    {},
    415,
  ],
  ['wrong media declaration', { ...payload, documents: [{ ...pdf, type: 'image/png' }, photo] }, {}, 415],
  ['missing second file', { ...payload, documents: [photo] }, {}, 400],
  ['inconsistent role', { ...payload, documents: [{ ...photo, role: 'vehicle' }, pdf] }, {}, 400],
]) {
  test(`rejects ${name} before contacting the provider`, async () => {
    const result = await POST(request(body, headers));
    assert.equal(result.status, expected);
    assert.equal((await result.json()).upstreamAttempted, false);
    assert.equal(calls.length, 0);
  });
}

test('checks the real decoded size of each document independent of the request header', async () => {
  const oversized = {
    ...photo,
    data: 'data:image/png;base64,' + 'A'.repeat(Math.ceil((MAX_FILE_BYTES + 3) / 3) * 4),
  };
  const res = await POST(request({ ...payload, documents: [photo, oversized] }, { 'content-length': '10' }));
  assert.equal(res.status, 413);
  assert.equal(calls.length, 0);
});

test('aggregate transfer limit includes optional documents and accepts the exact decoded boundary', async () => {
  function syntheticPng(size) {
    const bytes = Buffer.alloc(size);
    Buffer.from(png, 'base64').copy(bytes);
    return { type: 'image/png', data: 'data:image/png;base64,' + bytes.toString('base64') };
  }
  const half = syntheticPng(MAX_EXTRACTION_BYTES / 2);
  const exact = await POST(request({ consent: true, documents: [half, half] }));
  assert.equal(exact.status, 200);
  const extra = await POST(request({ consent: true, documents: [half, half, photo] }));
  assert.equal(extra.status, 413);
  assert.equal((await extra.json()).upstreamAttempted, false);
  assert.equal(calls.length, 1);
});

test('cancels an over-limit stream and handles split multi-byte input', async () => {
  const json = new TextEncoder().encode('{"text":"भारत"}');
  const split = new ReadableStream({
    start(controller) {
      for (const byte of json) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  assert.deepEqual(await readJson(split, json.length), { text: 'भारत' });
  const boundary = { text: 'a'.repeat(65526) + 'भारत' };
  const bytes = new TextEncoder().encode(JSON.stringify(boundary));
  assert.deepEqual(await readJson(new Response(bytes).body, bytes.length), boundary);
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(Uint8Array.of(65, 66));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(readJson(stream, 3), { code: 'PAYLOAD_TOO_LARGE' });
  assert.equal(cancelled, true);
});

test('client cancellation prevents a provider call', async () => {
  const abort = new AbortController();
  const req = request(payload, {}, abort.signal);
  abort.abort();
  const result = await POST(req);
  assert.equal(result.status, 408);
  assert.equal(calls.length, 0);
});

test('refusals, provider errors and incomplete responses fail closed', () => {
  const completed = { status: 'completed', output: [message] };
  for (const response of [
    null,
    {},
    [],
    { status: 'incomplete', output: [message] },
    { ...completed, error: { code: 'provider_error' } },
    { ...completed, incomplete_details: { reason: 'incomplete' } },
    { ...completed, output: [message, message] },
    { ...completed, output: [{ ...message, status: 'incomplete' }] },
    { ...completed, output: [{ ...message, content: [{ type: 'refusal', text: JSON.stringify(fields) }] }] },
    { ...completed, output: [{ ...message, content: [{ type: 'output_text', text: '{broken' }] }] },
  ])
    assert.equal(parseExtraction(response), null);
});

test('only one completed assistant message with the exact review fields is accepted', () => {
  const good = { status: 'completed', output: [message] };
  assert.deepEqual(parseExtraction(good), fields);
  const empty = { ...message, content: [] };
  for (const envelope of [
    { output: [message] },
    { status: 'completed', output_text: JSON.stringify(fields) },
    { ...good, output: [{ ...message, status: undefined }] },
    { ...good, output: [empty, message] },
    { ...good, output: [message, empty] },
    { ...good, output: [{ type: 'reasoning', status: 'incomplete' }, message] },
    { ...good, output: [{ ...message, content: [...message.content, { type: 'refusal' }] }] },
    { ...good, output: [{ ...message, content: [...message.content, ...message.content] }] },
  ])
    assert.equal(parseExtraction(envelope), null);
  for (const change of [
    { photoPlate: undefined },
    { photoPlate: '7' },
    { photoPlate: 'X'.repeat(33) },
    { photoPlate: 'ZZ00CJ0007\n' },
    { challanNumber: '\u202eTEST-001' },
    { challanNumber: 'Unknown' },
    { issueDate: '2026-02-30' },
    { photoFamily: 'Unlisted' },
    { owner: 'Fictional' },
    { notes: ['Unrequested'] },
    { location: 'Not part of the review' },
  ]) {
    const text = JSON.stringify({ ...fields, ...change });
    const answer = { ...message, content: [{ type: 'output_text', text }] };
    assert.equal(parseExtraction({ ...good, output: [answer] }), null, JSON.stringify(change));
  }
});

test('a cancellation during provider response reading cancels the stream and records an attempt', async () => {
  const controller = new AbortController();
  let cancelled = false;
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(stream) {
          stream.enqueue(new TextEncoder().encode('{"status":'));
        },
        pull() {
          controller.abort();
        },
        cancel() {
          cancelled = true;
        },
      }),
      { headers: { 'content-type': 'application/json' } },
    );
  const result = await POST(request(payload, {}, controller.signal));
  assert.equal(result.status, 408);
  assert.equal((await result.json()).upstreamAttempted, true);
  assert.equal(cancelled, true);
});

test('cancelling a partially received upload stops reading without contacting the provider', async () => {
  const controller = new AbortController();
  let cancelled = false;
  const body = new ReadableStream({
    start(stream) {
      stream.enqueue(new TextEncoder().encode('{"consent":true,'));
    },
    pull() {
      controller.abort();
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = await POST(
    new Request('https://example.test/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      duplex: 'half',
      signal: controller.signal,
    }),
  );
  assert.equal(response.status, 408);
  assert.equal((await response.json()).upstreamAttempted, false);
  assert.equal(cancelled, true);
  assert.equal(calls.length, 0);
});

test('provider failures never reflect private response bodies', async () => {
  for (const answer of [
    () => Response.json(null),
    () => new Response('secret example'),
    () => new Response('secret example', { status: 429 }),
    () => {
      throw new Error('secret example');
    },
  ]) {
    globalThis.fetch = answer;
    const result = await POST(request());
    assert.equal(result.status, 502);
    const failure = await result.json();
    assert.equal(failure.upstreamAttempted, true);
    assert.doesNotMatch(JSON.stringify(failure), /secret example/);
  }
});
