// Exercise the same edge bundle that is deployed. No external requests or real tokens.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Miniflare, convertV4MiniflareOptions, Response } from 'miniflare';
import { MAX_EXTRACTION_BYTES } from '../lib/uploads.ts';

const directory = resolve('dist/server');
const config = JSON.parse(readFileSync(resolve(directory, 'wrangler.json'), 'utf8'));
const entry = config.main.replace(/^\.\//u, '');
const modules = [
  entry,
  ...readdirSync(directory, { recursive: true }).filter((file) => file.endsWith('.js') && file !== entry),
].map((file) => ({ type: 'ESModule', path: resolve(directory, file) }));

const fields = {
  challanNumber: 'EXAMPLE',
  issueDate: '2026-04-20',
  recordPlate: 'ZZ00CJ0001',
  photoPlate: null,
  rcPlate: null,
  photoFamily: 'Unknown',
  rcFamily: null,
};
const sample = (bytes) => {
  const data = Buffer.alloc(bytes, 32);
  data.write('%PDF-1.7\n');
  data.write('%%EOF', bytes - 5);
  return {
    type: 'application/pdf',
    name: 'private-name.pdf',
    data: 'data:application/pdf;base64,' + data.toString('base64'),
  };
};
const two = (size = 128) => ({ consent: true, documents: [sample(64), sample(size - 64)] });
const localKey = 'fictional-worker-test';
const origin = 'https://example.test';
const target = origin + '/api/analyze';
let sent = 0;
let checks = 0;
let mode = 'valid';
let outboundError;
async function intercept(request) {
  sent++;
  try {
    assert.equal(request.url, 'https://api.openai.com/v1/responses');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers.get('Authorization'), 'Bearer ' + localKey);
    const payload = await request.json();
    assert.equal(payload.model, 'fixture-model');
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    assert.deepEqual(
      payload.input[0].content.slice(1).map((item) => item.filename),
      ['challan.pdf', 'vehicle.pdf'],
    );
    assert.equal(JSON.stringify(payload).includes('private-name'), false);
    if (mode === 'redirect')
      return new Response(null, { status: 307, headers: { location: 'https://elsewhere.test/' } });
    if (mode === 'busy') return new Response('provider detail', { status: 429 });
    if (mode === 'oversize') return new Response('x'.repeat(512 * 1024 + 1));
    const part =
      mode === 'refusal'
        ? { type: 'refusal', refusal: 'no' }
        : {
            type: 'output_text',
            text: JSON.stringify(mode === 'extra' ? { ...fields, owner: 'private' } : fields),
          };
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', role: 'assistant', status: 'completed', content: [part] }],
    });
  } catch (error) {
    outboundError = error;
    return new Response('interception failed', { status: 500 });
  }
}

async function run(configured) {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: 'review-qa',
          modulesRoot: directory,
          modules,
          compatibilityDate: config.compatibility_date,
          compatibilityFlags: config.compatibility_flags,
          bindings: { OPENAI_API_KEY: configured ? localKey : '', OPENAI_MODEL: 'fixture-model' },
          outboundService: intercept,
        },
      ],
      host: '127.0.0.1',
      port: 0,
      cf: false,
    }),
  );
  async function check(title, status, code, body, expectedCalls = 0, headers = {}) {
    const start = sent;
    const response = await mf.dispatchFetch(
      target,
      body
        ? {
            method: 'POST',
            headers: { origin, 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(body),
          }
        : {},
    );
    const raw = await response.text();
    if (outboundError) throw outboundError;
    assert.equal(response.status, status, title + ' returned ' + response.status + ' ' + raw.slice(0, 120));
    assert.match(response.headers.get('cache-control') || '', /no-store/u);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(sent - start, expectedCalls, title + ' provider calls');
    assert.doesNotMatch(
      raw,
      /fictional-worker-test|private-name|provider detail|data:application|fixture-model/u,
    );
    const json = JSON.parse(raw);
    if (!body) assert.deepEqual(json, { configured });
    else if (code) {
      assert.equal(json.code, code);
      assert.equal(json.upstreamAttempted, expectedCalls > 0);
      assert.equal(json.extraction, undefined);
    } else {
      assert.deepEqual(json.extraction, fields);
      assert.equal(json.responseStoredForRetrieval, false);
    }
    checks++;
    console.log('ok', checks, title, response.status);
  }
  try {
    await check(configured ? 'reader configured' : 'reader off', 200);
    if (!configured) {
      await check('keyless fallback', 503, 'LIVE_EXTRACTION_NOT_CONFIGURED', two());
      return;
    }
    await check('explicit consent', 403, 'CONSENT_REQUIRED', { ...two(), consent: false });
    await check('required source', 400, 'MISSING_DOCUMENTS', { consent: true, documents: [sample(64)] });
    await check('origin check', 403, 'ORIGIN_MISMATCH', two(), 0, { origin: 'https://elsewhere.test' });
    await check('valid seven-field response', 200, null, two(), 1);
    for (const [type, code] of [
      ['refusal', 'INVALID_EXTRACTION'],
      ['extra', 'INVALID_EXTRACTION'],
      ['busy', 'EXTRACTION_FAILED'],
      ['redirect', 'EXTRACTION_FAILED'],
      ['oversize', 'INVALID_UPSTREAM_RESPONSE'],
    ]) {
      mode = type;
      await check('provider ' + type, 502, code, two(), 1);
    }
    mode = 'valid';
    await check('one byte over combined limit', 413, 'PAYLOAD_TOO_LARGE', two(MAX_EXTRACTION_BYTES + 1));
    await check('at combined limit', 200, null, two(MAX_EXTRACTION_BYTES), 1);
  } finally {
    await mf.dispose();
  }
}
await run(false);
await run(true);
console.log(checks, 'Worker checks passed with', sent, 'intercepted provider calls.');
