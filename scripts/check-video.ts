import { checkMovie } from './movie.ts';
import receipt from '../submission/video.json' with { type: 'json' };

const args = process.argv.slice(2);
const original = args.includes('--original');
const path = args.find((arg) => !arg.startsWith('--')) ?? receipt.path;
const { bytes, seconds } = checkMovie(path, original ? receipt : undefined);
console.log(
  `${path} · ${bytes} bytes · ${seconds.toFixed(2)} seconds${original ? ' · archive verified' : ''}`,
);
