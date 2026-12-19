import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { checkDuration, movieHeader } from './movie.ts';
import receipt from '../submission/video.json' with { type: 'json' };

const args = process.argv.slice(2);
const original = args.includes('--original');
const path = args.find((arg) => !arg.startsWith('--')) ?? receipt.path;
const video = readFileSync(path);
const header = movieHeader(video);
const seconds = checkDuration(header);
if (original) {
  const digest = createHash('sha256').update(video).digest('hex');
  if (
    video.length !== receipt.bytes ||
    digest !== receipt.sha256 ||
    header.toString('base64') !== receipt.movieHeader
  ) {
    throw new Error('The video differs from the archived submission');
  }
}
console.log(
  `${path} · ${video.length} bytes · ${seconds.toFixed(2)} seconds${original ? ' · archive verified' : ''}`,
);
