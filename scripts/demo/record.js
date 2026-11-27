// Records docs/demo.gif of the real popup driving real tabs.
// Usage: npm run demo   (needs ffmpeg on PATH)
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES, pageHtml, siteFor } from './sites.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const work = path.join(root, '.demo');
const ext = path.join(work, 'ext');
const docs = path.join(root, 'docs');
const SIZE = { width: 960, height: 600 };

// 1. Demo build: the real extension plus the stage and the popup shim.
fs.rmSync(work, { recursive: true, force: true });
fs.cpSync(path.join(root, 'src'), ext, { recursive: true });
fs.cpSync(path.join(root, 'scripts/demo'), path.join(ext, 'demo'), {
  recursive: true,
  filter: (src) => !src.endsWith('record.js'),
});
const popupHtml = path.join(ext, 'popup/popup.html');
fs.writeFileSync(
  popupHtml,
  fs.readFileSync(popupHtml, 'utf8').replace(
    '<script type="module" src="popup.js">',
    '<script src="../demo/shim.js"></script>\n    <script type="module" src="popup.js">',
  ),
);

const extPath = fs.realpathSync(ext);
const extId = [...createHash('sha256').update(extPath).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join('');

// 2. Browser with fake sites served locally.
const context = await chromium.launchPersistentContext('', {
  headless: false,
  args: [
    // Headed: headless Chrome's 800x600 virtual screen clips the recording.
    // Keep background windows rendering at full speed while the demo window has focus.
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
  ],
  viewport: SIZE,
  recordVideo: { dir: path.join(work, 'video'), size: SIZE },
});
const launchedAt = Date.now();
await context.route(/^https:\/\//, (route) => {
  const site = siteFor(route.request().url());
  return site ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageHtml(site) }) : route.abort();
});

const page = context.pages()[0] ?? (await context.newPage());
await page.goto(`chrome-extension://${extId}/demo/stage.html`);
await page.waitForFunction(() => window.demoStage);

// 3. Open the demo tabs in their own window and give them a browsing history.
// Tabs start blank and are navigated by Playwright so the fake-site routes apply.
const blank = SITES.map((_, i) => `about:blank#${i}`);
const windowId = await page.evaluate(async (urls) => (await chrome.windows.create({ url: urls, focused: false })).id, blank);
let tabPages = [];
await expectPages();
async function expectPages() {
  for (let tries = 0; tries < 50; tries++) {
    tabPages = context.pages().filter((p) => p.url().startsWith('about:blank#'));
    if (tabPages.length === SITES.length) return;
    await page.waitForTimeout(100);
  }
  throw new Error(`Expected ${SITES.length} demo tabs, found ${tabPages.length}`);
}
await Promise.all(tabPages.map((p) => p.goto(SITES[Number(p.url().split('#')[1])].url)));
await page.waitForFunction(async (id) => {
  const tabs = await chrome.tabs.query({ windowId: id });
  return tabs.every((t) => t.status === 'complete' && t.favIconUrl);
}, windowId);
for (const index of [5, 1, 3, 2, 0]) {
  await page.evaluate(
    async ({ id, index }) => {
      const [tab] = await chrome.tabs.query({ windowId: id, index });
      await chrome.tabs.update(tab.id, { active: true });
    },
    { id: windowId, index },
  );
  await page.waitForTimeout(60);
}
await page.evaluate((id) => window.demoStage.attach(id), windowId);

// 4. Scenes.
const pause = (ms) => page.waitForTimeout(ms);
const caption = (text) => page.evaluate((t) => window.demoStage.caption(t), text);
const keycast = (...keys) => page.evaluate((k) => window.demoStage.keycast(...k), keys);
const press = async (key, label = key) => {
  await keycast(label);
  await page.keyboard.press(key);
};
const prefix = async () => {
  await keycast('⌃', 'A');
  await page.evaluate(() => window.demoStage.openPopup());
};

await pause(400);
const startAt = (Date.now() - launchedAt) / 1000;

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
await context.close();
const webm = await video.path();

// 5. Encode.
fs.mkdirSync(docs, { recursive: true });
const ss = startAt.toFixed(2);
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ss, '-i', webm, ...args]);
ffmpeg(
  '-vf',
  'crop=960:580:0:0,fps=15,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  path.join(docs, 'demo.gif'),
);
fs.rmSync(work, { recursive: true, force: true });
console.log('Wrote docs/demo.gif');
