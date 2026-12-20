import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  imagePoint,
  maskBetween,
  maskFromPercent,
  paintPhoto,
  photoIssue,
  usableDimensions,
} from '../lib/photo-mask.ts';
import { MAX_FILE_BYTES } from '../lib/uploads.ts';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const file = (bytes, type = 'image/png') => new File([bytes], 'fictional.png', { type });
const size = { width: 401, height: 319 };

test('accepts a still PNG, rejects PDFs, empty images and mismatched JPEG or PNG signatures', async () => {
  assert.equal(await photoIssue(file(png)), null);
  assert.equal(await photoIssue(file('', 'image/jpeg')), 'unreadable');
  assert.equal(await photoIssue(file('%PDF-1.7', 'application/pdf')), 'format');
  assert.equal(await photoIssue(file('%PDF-1.7')), 'format');
  assert.equal(await photoIssue(file(png, 'image/jpeg')), 'format');
  assert.equal(await photoIssue(file(png, '')), 'format');
  assert.equal(await photoIssue(file(png.subarray(0, 24))), 'unreadable');
});

test('checks the byte cap before reading and reports unreadable local files', async () => {
  let reads = 0;
  const source = {
    type: 'image/png',
    size: MAX_FILE_BYTES + 1,
    async arrayBuffer() {
      reads++;
      throw new Error('Closed file');
    },
  };
  assert.equal(await photoIssue(source), 'large');
  assert.equal(reads, 0);
  assert.equal(await photoIssue({ ...source, size: MAX_FILE_BYTES }), 'unreadable');
  assert.equal(reads, 1);
});

test('limits both edges and total pixels before decoding, including animated PNGs', async () => {
  for (const [width, height, ok] of [
    [4000, 4000, true],
    [4000, 4001, false],
    [8192, 1, true],
    [8193, 1, false],
    [10, 8193, false],
    [0, 1, false],
    [1, 0, false],
    [0xffffffff, 1, false],
  ]) {
    assert.equal(usableDimensions({ width, height }), ok);
    // Only testing the header pass. The browser must still decode the file.
    const changed = Buffer.from(png);
    changed.writeUInt32BE(width, 16);
    changed.writeUInt32BE(height, 20);
    assert.equal(await photoIssue(file(changed)), ok ? null : 'dimensions');
  }
  const chunk = Buffer.alloc(20);
  chunk.writeUInt32BE(8, 0);
  chunk.write('acTL', 4);
  const animated = Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);
  assert.equal(await photoIssue(file(animated)), 'unreadable');
  assert.equal(usableDimensions({ width: 10.25, height: 10 }), false);
});

test('checks JPEG frame size after metadata for baseline and progressive images', async () => {
  const header = Buffer.from([
    0xff,
    0xd8,
    0xff,
    0xe1,
    0,
    6,
    1,
    2,
    3,
    4, // SOI, APP1
    0xff,
    0xc0,
    0,
    11,
    8,
    0,
    10,
    0,
    20,
    1,
    1,
    17,
    0, // SOF0
  ]);
  const check = (bytes) => photoIssue(file(bytes, 'image/jpeg'));
  assert.equal(await check(header), null);
  header[11] = 0xc2;
  assert.equal(await check(header), null);
  header.writeUInt16BE(8193, 17);
  assert.equal(await check(header), 'dimensions');
  assert.equal(await check(header.subarray(0, -1)), 'unreadable');
  header[11] = 0xda;
  assert.equal(await check(header), 'unreadable');
  header[5] = 1;
  assert.equal(await check(header), 'unreadable');
});

test('maps screen coordinates to native pixels, clipping pointer releases outside the picture', () => {
  const rect = { left: 15.5, top: 77, width: 200.5, height: 159.5 };
  assert.deepEqual(imagePoint({ x: 15.5, y: 77 }, rect, size), { x: 0, y: 0 });
  assert.deepEqual(imagePoint({ x: 16.5, y: 150 }, rect, size), { x: 2, y: 146 });
  assert.deepEqual(imagePoint({ x: -80, y: 400 }, rect, size), { x: 0, y: 319 });
  assert.deepEqual(imagePoint({ x: 500, y: 39 }, rect, size), { x: 401, y: 0 });
});

test('rounds fractional edges outward in either direction and ignores zero-area gestures', () => {
  const a = { x: 302.2, y: 100.3 };
  const b = { x: 15.9, y: 21.8 };
  const expected = { x: 15, y: 21, width: 288, height: 80 };
  assert.deepEqual(maskBetween(a, b), expected);
  assert.deepEqual(maskBetween(b, a), expected);
  assert.equal(maskBetween(a, { ...b, y: a.y }), null);
  assert.equal(maskBetween(a, { ...b, x: a.x }), null);
  assert.equal(maskBetween(a, { ...b, x: NaN }), null);
});

test('numeric controls use the same full-coverage rounding and refuse out-of-bounds boxes', () => {
  const fields = { x: '50', y: '75', width: '50', height: '25' };
  assert.deepEqual(maskFromPercent(fields, size), { x: 200, y: 239, width: 201, height: 80 });
  assert.deepEqual(maskFromPercent({ x: '0', y: '0', width: '100', height: '100' }, size), {
    x: 0,
    y: 0,
    ...size,
  });
  for (const invalid of [
    { x: '' },
    { x: '-1' },
    { y: '76' },
    { width: '51' },
    { width: '0' },
    { height: '0' },
    { height: '1.2' },
    { y: '1e1' },
    { x: '  ' },
  ])
    assert.equal(maskFromPercent({ ...fields, ...invalid }, size), null);
});

test('flattens a white background, the original and every solid black rectangle in that order', () => {
  const draws = [];
  const ctx = {
    fillRect(...args) {
      draws.push([this.fillStyle, ...args]);
    },
    drawImage(...args) {
      draws.push(['image', ...args]);
    },
  };
  const canvas = {
    ...size,
    getContext(type, options) {
      assert.equal(type, '2d');
      assert.deepEqual(options, { alpha: false });
      return ctx;
    },
  };
  const first = { x: 20, y: 1, width: 30, height: 50 };
  const second = { x: 0, y: 6, width: 99, height: 30 };
  paintPhoto(canvas, size, [first, second]);
  assert.deepEqual(draws, [
    ['#ffffff', 0, 0, 401, 319],
    ['image', size, 0, 0],
    ['#000000', 20, 1, 30, 50],
    ['#000000', 0, 6, 99, 30],
  ]);
  draws.length = 0;
  paintPhoto(canvas, size, [first]);
  assert.equal(draws.length, 3);
  assert.throws(() => paintPhoto({ ...canvas, width: 1 }, size, []), /image surface/);
  assert.throws(() => paintPhoto({ ...canvas, getContext: () => null }, size, []), /image surface/);
});
