// Renders Chrome Web Store / AMO assets into docs/store/:
//   screenshot-{1,2,3}.png (1280x800) and promo-small.png (440x280).
// Usage: npm run store-assets   (opens a Chrome window briefly)
import fs from 'node:fs';
import path from 'node:path';
import { launchDemo, root } from './harness.js';

const out = path.join(root, 'docs/store');
fs.mkdirSync(out, { recursive: true });

// Lay out at 960x600 (same as the GIF) and capture at 4/3 scale = 1280x800.
const demo = await launchDemo({ size: { width: 960, height: 600 }, deviceScaleFactor: 4 / 3 });
const { page, pause, caption, press, prefix } = demo;
const shot = (name) => page.screenshot({ path: path.join(out, name) });

await caption('Press Ctrl+A to see every binding, then one key to act');
await prefix();
await pause(350); // keycast visible, popup sized
await shot('screenshot-1.png');

await caption('w: fuzzy-search every tab in every window, by title or URL');
await press('w');
await page.keyboard.type('docs');
await pause(900); // let the keycast fade
await shot('screenshot-2.png');

await page.evaluate(() => window.demoStage.closePopup());
await caption('Rebind every follow-up key. No data collected, only 2 permissions');
await demo.openOptions();
await pause(300);
await shot('screenshot-3.png');

// Promo tile: plain page at exact store size.
const tile = await demo.context.newPage();
await tile.setViewportSize({ width: 440, height: 280 });
await tile.goto(demo.extUrl('demo/promo.html'));
await tile.waitForLoadState('load');
await tile.screenshot({ path: path.join(out, 'promo-small.png'), scale: 'css' });

await demo.close();
demo.cleanup();
console.log('Wrote docs/store/screenshot-{1,2,3}.png and promo-small.png');
