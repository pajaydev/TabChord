import { test as base, chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const extensionPath = realpathSync(fileURLToPath(new URL('../../src', import.meta.url)));

// Chrome derives an unpacked extension's ID from its absolute path:
// first 32 hex chars of SHA-256(path), each mapped 0-f -> a-p.
const extensionId = [...createHash('sha256').update(extensionPath).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join('');

export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        '--headless=new', // new headless mode supports extensions
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
    // In the toolbar, the popup closes itself after an action. Here it runs in a
    // tab, so record the close instead of racing Playwright against it.
    await context.addInitScript(() => {
      window.close = () => (document.documentElement.dataset.closed = 'true');
    });
    await use(context);
    await context.close();
  },

  // eslint-disable-next-line no-empty-pattern
  extensionUrl: async ({}, use) => {
    await use((path) => `chrome-extension://${extensionId}/${path}`);
  },

  /** Opens tabs with the given titles; returns an extension page for querying tab state. */
  openTabs: async ({ context, extensionUrl }, use) => {
    await use(async (titles) => {
      for (const title of titles) {
        const page = await context.newPage();
        await page.goto(`data:text/html;charset=utf-8,<title>${encodeURIComponent(title)}</title>`);
      }
      const observer = await context.newPage();
      await observer.goto(extensionUrl('options/options.html'));
      return observer;
    });
  },
});

export const activeTabTitle = (observer) =>
  observer.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tab?.title;
  });

/** Resolves once the popup has asked to close itself (i.e. finished its action). */
export const popupClosed = (popup) => popup.waitForFunction(() => document.documentElement.dataset.closed === 'true');

export { expect } from '@playwright/test';
