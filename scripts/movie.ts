import { createHash } from 'node:crypto';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

interface Bytes {
  length: number;
  subarray(start: number, end: number): Buffer;
}

/** Follow MP4 box lengths without loading payloads, including 64-bit AVAssetWriter media boxes. */
function box(input: Bytes, type: string, offset = 0, end = input.length) {
  while (offset + 8 <= end) {
    const header = input.subarray(offset, offset + 8);
    const length = header.readUInt32BE(0);
    const headerSize = length === 1 ? 16 : 8;
    if (offset + headerSize > end) throw new Error('Missing extended size');
    const size = length === 1
      ? Number(input.subarray(offset + 8, offset + 16).readBigUInt64BE(0))
      : length || end - offset;
    if (size < headerSize || size > end - offset) throw new Error('Invalid box length');
    if (header.toString('latin1', 4, 8) === type) {
      return { start: offset, payload: offset + headerSize, end: offset + size };
    }
    offset += size;
  }
  throw new Error('Missing ' + type + ' box');
}

function headerRange(video: Bytes) {
  const moov = box(video, 'moov');
  return box(video, 'mvhd', moov.payload, moov.end);
}

export function movieHeader(video: Buffer) {
  const { start, end } = headerRange(video);
  return video.subarray(start, end);
}

export function durationSeconds(input: Bytes, range = box(input, 'mvhd')) {
  // Even a very large mvhd only needs its first 32 payload bytes for timing.
  const mvhd = input.subarray(range.payload, Math.min(range.payload + 32, range.end));
  const version = mvhd.readUInt8(0);
  if (version > 1) throw new Error('Unknown mvhd version');
  const timescale = mvhd.readUInt32BE(version ? 20 : 12);
  const ticks = version ? Number(mvhd.readBigUInt64BE(24)) : mvhd.readUInt32BE(16);
  if (!timescale || !Number.isSafeInteger(ticks)) throw new Error('Invalid movie times');
  return ticks / timescale;
}

export function checkDuration(input: Bytes, range = box(input, 'mvhd')) {
  const seconds = durationSeconds(input, range);
  if (seconds <= 60 || seconds > 120) throw new Error(`Unexpected run time ${seconds} s`);
  return seconds;
}

interface Receipt {
  bytes: number;
  sha256: string;
  movieHeader: string;
}

export function checkMovie(path: string, receipt?: Receipt) {
  const fd = openSync(path, 'r');
  try {
    const bytes = fstatSync(fd).size;
    const file: Bytes = {
      length: bytes,
      subarray(start, end) {
        const data = Buffer.allocUnsafe(end - start);
        let offset = 0;
        while (offset < data.length) {
          const n = readSync(fd, data, offset, data.length - offset, start + offset);
          if (!n) throw new Error('Unexpected end of file');
          offset += n;
        }
        return data;
      },
    };
    const range = headerRange(file);
    const seconds = checkDuration(file, range);
    if (receipt) {
      const expected = Buffer.byteLength(receipt.movieHeader, 'base64');
      const mismatch = new Error('The video differs from the archived submission');
      if (bytes !== receipt.bytes || range.end - range.start !== expected) throw mismatch;
      if (file.subarray(range.start, range.end).toString('base64') !== receipt.movieHeader) throw mismatch;

      // Positional header reads leave the file pointer at byte zero for the full digest.
      const hash = createHash('sha256');
      const chunk = Buffer.allocUnsafe(256 * 1024);
      let total = 0;
      while (true) {
        const n = readSync(fd, chunk);
        if (!n) break;
        hash.update(chunk.subarray(0, n));
        total += n;
      }
      if (total !== bytes || hash.digest('hex') !== receipt.sha256) throw mismatch;
    }
    return { bytes, seconds };
  } finally {
    closeSync(fd);
  }
}
