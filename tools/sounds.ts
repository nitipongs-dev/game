/*
 * Renders every sound of the game into a folder as WAV files and prints what can be measured:
 *   npm run sounds -- [folder]
 * What cannot be measured is whether it is fun, so listen to them on a phone after every change.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import type { Sound } from '../src/web/sound/car.ts';
import { RATE, record } from './studio.ts';

const SOUNDS: Record<string, Sound> = {
  lights: { name: 'lights' },
  launch: { name: 'launch' },
  flyby: { name: 'flyby', car: 0 },
  shift: { name: 'shift' },
  hurry: { name: 'hurry', left: 4 },
  stall: { name: 'stall' },
  bingo: { name: 'gears', from: 1, to: 1 },
  'rush-2': { name: 'gears', from: 1, to: 2 },
  'rush-3': { name: 'gears', from: 3, to: 3 },
  'rush-6': { name: 'gears', from: 5, to: 6 },
  yo: { name: 'yo' },
  finish: { name: 'finish' },
};

function wav(samples: Buffer): Buffer {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + samples.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(samples.length, 40);
  return Buffer.concat([head, samples]);
}

const folder = process.argv[2] ?? 'dist/sounds';
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const takes = await record(await browser.newPage(), Object.values(SOUNDS));
await browser.close();

console.log('sound      seconds  faded at   peak  loudness  on a phone');
Object.keys(SOUNDS).forEach((name, index) => {
  const { seconds, fadedAt, peak, loudness, onPhone, samples } = takes[index];
  writeFileSync(join(folder, `${name}.wav`), wav(Buffer.from(samples, 'base64')));
  const columns = [seconds.toFixed(2), fadedAt.toFixed(2), peak.toFixed(2), `${loudness.toFixed(1)} dB`, `${Math.round(onPhone * 100)}%`];
  console.log(name.padEnd(10), ...columns.map((text, column) => text.padStart([7, 9, 6, 9, 11][column])));
});
console.log(`Saved in ${folder}`);
