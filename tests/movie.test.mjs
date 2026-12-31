import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { movieHeader, checkDuration, checkMovie } from '../scripts/movie.ts';

function box(type, payload, extended = false) {
  const header = Buffer.alloc(extended ? 16 : 8);
  const total = header.length + payload.length;
  header.writeUInt32BE(extended ? 1 : total);
  header.write(type, 4);
  if (extended) header.writeBigUInt64BE(BigInt(total), 8);
  return Buffer.concat([header, payload]);
}

function sample(seconds, version = 0, scale = 600) {
  const content = Buffer.alloc(version ? 32 : 20);
  content[0] = version;
  content.writeUInt32BE(scale, version ? 20 : 12);
  if (version) content.writeBigUInt64BE(BigInt(seconds * scale), 24);
  else content.writeUInt32BE(seconds * scale, 16);
  return box('mvhd', content);
}

test('video duration skips media contents and supports both MP4 timing versions', () => {
  for (const version of [0, 1]) {
    const media = box('mdat', sample(4), true);
    const video = Buffer.concat([media, box('moov', sample(120, version))]);
    assert.equal(checkDuration(movieHeader(video)), 120);
  }
});
test('missing and malformed boxes, impossible times and out-of-range durations fail closed', () => {
  for (const invalid of [
    Buffer.alloc(0),
    box('mdat', sample(100)),
    box('moov', sample(90)).subarray(0, 15),
    Buffer.from('000000016d646174', 'hex'),
  ]) {
    assert.throws(() => movieHeader(invalid));
  }
  for (const invalid of [sample(60), sample(121), sample(100, 0, 0), sample(80, 2)])
    assert.throws(() => checkDuration(invalid));
});

function moviePath(t) {
  const dir = mkdtempSync(join(tmpdir(), 'challan-movie-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'fictional.mp4');
}

test('file checks skip media for timing but hash every byte for archive verification', (t) => {
  const path = moviePath(t);
  const header = sample(95, 1);
  const video = Buffer.concat([
    box('mdat', Buffer.alloc(512 * 1024 + 17), true),
    box('moov', Buffer.concat([box('free', sample(61)), header]), true),
  ]);
  const receipt = {
    bytes: video.length,
    movieHeader: header.toString('base64'),
    sha256: createHash('sha256').update(video).digest('hex'),
  };
  writeFileSync(path, video);
  assert.deepEqual(checkMovie(path, receipt), { bytes: video.length, seconds: 95 });
  for (const changed of [{ bytes: video.length + 1 }, { movieHeader: sample(92, 1).toString('base64') }]) {
    assert.throws(() => checkMovie(path, { ...receipt, ...changed }), /differs/);
  }
  video[400_000] ^= 1;
  writeFileSync(path, video);
  assert.equal(checkMovie(path).seconds, 95);
  assert.throws(() => checkMovie(path, receipt), /differs/);
});

test('file reads respect zero-length boxes, parent boundaries and truncated timing fields', (t) => {
  const path = moviePath(t);
  const video = box('moov', sample(96));
  video.writeUInt32BE(0, 0);
  video.writeUInt32BE(0, 8);
  writeFileSync(path, video);
  assert.equal(checkMovie(path).seconds, 96);
  for (const invalid of [
    Buffer.concat([box('moov', Buffer.alloc(0)), sample(80)]),
    box('moov', sample(80).subarray(0, 9)),
    box('moov', box('mvhd', Buffer.of(1))),
    box('moov', sample(121)),
  ]) {
    writeFileSync(path, invalid);
    assert.throws(() => checkMovie(path));
  }
});
