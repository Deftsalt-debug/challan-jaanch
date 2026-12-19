import test from 'node:test';
import assert from 'node:assert/strict';
import { movieHeader, checkDuration } from '../scripts/movie.ts';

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
