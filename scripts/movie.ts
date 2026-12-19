import type { Buffer } from 'node:buffer';

/** Follow MP4 box lengths, including the 64-bit media-data size written by AVAssetWriter. */
function box(input: Buffer, type: string) {
  let offset = 0;
  while (offset + 8 <= input.length) {
    const length = input.readUInt32BE(offset);
    const headerSize = length === 1 ? 16 : 8;
    if (offset + headerSize > input.length) throw new Error('Missing extended size');
    const size = length === 1 ? Number(input.readBigUInt64BE(offset + 8)) : length || input.length - offset;
    if (size < headerSize || size > input.length - offset) throw new Error('Invalid box length');
    if (input.toString('latin1', offset + 4, offset + 8) === type) {
      const raw = input.subarray(offset, offset + size);
      return { raw, payload: raw.subarray(headerSize) };
    }
    offset += size;
  }
  throw new Error('Missing ' + type + ' box');
}

export function movieHeader(video: Buffer) {
  return box(box(video, 'moov').payload, 'mvhd').raw;
}

export function durationSeconds(header: Buffer) {
  const mvhd = box(header, 'mvhd').payload;
  const version = mvhd.readUInt8(0);
  if (version > 1) throw new Error('Unknown mvhd version');
  const timescale = mvhd.readUInt32BE(version ? 20 : 12);
  const ticks = version ? Number(mvhd.readBigUInt64BE(24)) : mvhd.readUInt32BE(16);
  if (!timescale || !Number.isSafeInteger(ticks)) throw new Error('Invalid movie times');
  return ticks / timescale;
}

export function checkDuration(header: Buffer) {
  const seconds = durationSeconds(header);
  if (seconds <= 60 || seconds > 120) throw new Error(`Unexpected run time ${seconds} s`);
  return seconds;
}
