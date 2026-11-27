// Shared setup for the demo GIF and store screenshots: builds the extension
// plus the demo stage, opens 8 fake-site tabs in their own window, and returns
// helpers to drive the stage. Node-only (not copied into the demo build).
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES, pageHtml, siteFor } from './sites.js';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const work = path.join(root, '.demo');
const NODE_ONLY = ['harness.js', 'record.js', 'screenshots.js'];

function buildDemoExtension() {
  const ext = path.join(work, 'ext');
  fs.rmSync(work, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'src'), ext, { recursive: true });
  fs.cpSync(path.join(root, 'scripts/demo'), path.join(ext, 'demo'), {
    recursive: true,
    filter: (src) => !NODE_ONLY.includes(path.basename(src)),
  });
  // Load the shim before popup.js so the popup acts as if opened from the demo window.
  const popupHtml = path.join(ext, 'popup/popup.html');
  fs.writeFileSync(
    popupHtml,
    fs.readFileSync(popupHtml, 'utf8').replace(
      '<script type="module" src="popup.js">',
      '<script src="../demo/shim.js"></script>\n    <script type="module" src="popup.js">',
    ),
  );
  return fs.realpathSync(ext);
}

// Chrome derives an unpacked extension's ID from its absolute path.
const extensionId = (extPath) =>
  [...createHash('sha256').update(extPath).digest('hex').slice(0, 32)]
    .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
    .join('');

/**
 * @param {{ size: {width:number,height:number}, deviceScaleFactor?: number, recordVideo?: boolean }} options
 */
export async function launchDemo({ size, deviceScaleFactor = 1, recordVideo = false }) {
  const extPath = buildDemoExtension();
  const extUrl = (p) => `chrome-extension://${extensionId(extPath)}/${p}`;

  const context = await chromium.launchPersistentContext('', {
    // Headed: headless Chrome's 800x600 virtual screen clips video recordings.
    headless: false,
    args: [
      // Keep the stage rendering at full speed while the demo window has focus.
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      `--disable-extensions-except=${extPath}`,
      `--load-extension=${extPath}`,
    ],
    viewport: size,
    deviceScaleFactor,
    ...(recordVideo && { recordVideo: { dir: path.join(work, 'video'), size } }),
  });
  const launchedAt = Date.now();

  // Serve the fake sites locally; never touch the network.
  await context.route(/^https:\/\//, (route) => {
    const site = siteFor(route.request().url());
    return site ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageHtml(site) }) : route.abort();
  });

  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(extUrl('demo/stage.html'));
  await page.waitForFunction(() => window.demoStage);

  // Demo tabs live in their own window. They start blank and are navigated by
  // Playwright so the routes above apply.
  const windowId = await page.evaluate(
    async (urls) => (await chrome.windows.create({ url: urls, focused: false })).id,
    SITES.map((_, i) => `about:blank#${i}`),
  );
  let tabPages = [];
  for (let tries = 0; tabPages.length !== SITES.length; tries++) {
    if (tries === 50) throw new Error(`Expected ${SITES.length} demo tabs, found ${tabPages.length}`);
    await page.waitForTimeout(100);
    tabPages = context.pages().filter((p) => p.url().startsWith('about:blank#'));
  }
  await Promise.all(tabPages.map((p) => p.goto(SITES[Number(p.url().split('#')[1])].url)));
  await page.waitForFunction(async (id) => {
    const tabs = await chrome.tabs.query({ windowId: id });
    return tabs.every((t) => t.status === 'complete' && t.favIconUrl);
  }, windowId);

  // A browsing history, so "last used" and recency ordering have something to show.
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

  const stage = (method, ...args) => page.evaluate(([m, a]) => window.demoStage[m](...a), [method, args]);
  const helpers = {
    pause: (ms) => page.waitForTimeout(ms),
    caption: (text) => stage('caption', text),
    keycast: (...keys) => stage('keycast', ...keys),
    async press(key, label = key) {
      await helpers.keycast(label);
      await page.keyboard.press(key);
    },
    async prefix() {
      await helpers.keycast('⌃', 'A');
      await stage('openPopup');
    },
    openOptions: () => stage('openOptions'),
  };

  return {
    context,
    page,
    launchedAt,
    extUrl,
    ...helpers,
    async close() {
      await context.close();
    },
    cleanup: () => fs.rmSync(work, { recursive: true, force: true }),
  };
}
