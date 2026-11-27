// Records docs/demo.gif of the real popup driving real tabs.
// Usage: npm run demo   (needs ffmpeg on PATH; opens a Chrome window)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launchDemo, root } from './harness.js';

const demo = await launchDemo({ size: { width: 960, height: 600 }, recordVideo: true });
const { page, pause, caption, press, prefix } = demo;

await pause(400);
const startAt = (Date.now() - demo.launchedAt) / 1000;

await caption('8 tabs open. Press the prefix key: Ctrl+A');
await pause(1200);
await prefix();
await pause(1800);

await caption('w → fuzzy-search every tab');
await press('w');
await pause(1000);
await page.keyboard.type('roadmap', { delay: 140 });
await pause(800);
await press('Enter', '⏎');
await pause(1500);

await caption('l → back to the last used tab');
await prefix();
await pause(700);
await press('l');
await pause(1500);

await caption('Matches URLs too');
await prefix();
await pause(400);
await press('w');
await pause(400);
await page.keyboard.type('mozilla', { delay: 120 });
await pause(800);
await press('Enter', '⏎');
await pause(1500);

await caption('1–9 → jump straight to tab N');
await prefix();
await pause(600);
await press('4');
await pause(1500);

await caption('TabChord · every key is rebindable');
await pause(1800);

const video = page.video();
await demo.close();
const webm = await video.path();

const out = path.join(root, 'docs/demo.gif');
fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-ss',
  startAt.toFixed(2),
  '-i',
  webm,
  '-vf',
  'crop=960:580:0:0,fps=15,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  out,
]);
demo.cleanup();
console.log('Wrote docs/demo.gif');
