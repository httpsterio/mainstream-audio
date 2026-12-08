// Draws the waveform for every MP3 in this folder: mstrm-006-01.mp3 gets mstrm-006-01.json.
// The website shows these as the seek bar. Run after adding or replacing a track:
//
//   node make-waveforms.mjs
//
// Needs ffmpeg.

import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const POINTS = 400; // slices per track; the site merges them to fit the space
const CONTRAST = 2.2; // loud masters are nearly flat; this brings out the quiet parts

for (const name of readdirSync(HERE).filter((f) => f.endsWith('.mp3')).sort()) {
  // the whole track as one channel of 16-bit samples
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(HERE, name), '-ac', '1', '-ar', '11025', '-f', 's16le', '-'], {
    maxBuffer: 1 << 28,
  });
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);

  // loudness (root mean square) of each slice
  const loud = Array.from({ length: POINTS }, (_, i) => {
    const from = Math.floor((i * samples.length) / POINTS);
    const to = Math.floor(((i + 1) * samples.length) / POINTS);
    let sum = 0;
    for (let j = from; j < to; j++) sum += samples[j] * samples[j];
    return Math.sqrt(sum / Math.max(1, to - from));
  });

  // scale to the loud end of the track, so every track fills the height
  const top = [...loud].sort((a, b) => a - b)[Math.floor(POINTS * 0.98)] || 1;
  const peaks = loud.map((v) => Math.round(100 * Math.min(1, v / top) ** CONTRAST));

  writeFileSync(join(HERE, name.replace(/\.mp3$/, '.json')), JSON.stringify({ peaks }) + '\n');
  console.log(name);
}
