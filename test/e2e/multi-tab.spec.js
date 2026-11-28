import { activeTabTitle, expect, popupClosed, test } from './fixtures.js';

// End-to-end scenarios with many tabs and multiple windows. Like the other e2e
// tests, popup.html runs in a tab, so that tab counts as the "current" tab.

const dataUrl = (title) => `data:text/html;charset=utf-8,<title>${encodeURIComponent(title)}</title>`;

/** Opens a second window with the given tab titles; resolves to its window id. */
const openWindow = (observer, titles) =>
  observer.evaluate(async (urls) => {
    const win = await chrome.windows.create({ url: urls, focused: false });
    await new Promise((resolve) => {
      const check = async () => {
        const tabs = await chrome.tabs.query({ windowId: win.id });
        if (tabs.every((t) => t.status === 'complete' && t.title && !t.title.startsWith('data:'))) resolve();
        else setTimeout(check, 50);
      };
      check();
    });
    return win.id;
  }, titles.map(dataUrl));

const activeTitleIn = (observer, windowId) =>
  observer.evaluate(async (id) => (await chrome.tabs.query({ windowId: id, active: true }))[0]?.title, windowId);

const tabCount = (observer) => observer.evaluate(async () => (await chrome.tabs.query({})).length);

async function openPopup(context, extensionUrl) {
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await expect(popup.locator('#hints li').first()).toBeVisible();
  return popup;
}

test('search finds and switches to a tab in another window', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Notes', 'Beta Mail']);
  const otherWindow = await openWindow(observer, ['Gamma Ledger', 'Delta Board', 'Epsilon Wiki']);
  const popup = await openPopup(context, extensionUrl);

  await popup.keyboard.press('w');
  await popup.keyboard.type('ledger');
  await expect(popup.locator('#results li .title').first()).toHaveText('Gamma Ledger');
  await popup.keyboard.press('Enter');
  await popupClosed(popup);

  await expect.poll(() => activeTitleIn(observer, otherWindow)).toBe('Gamma Ledger');
  await expect
    .poll(() => observer.evaluate(async () => (await chrome.windows.getLastFocused()).id))
    .toBe(otherWindow);
});

test('handles hundreds of tabs: renders lazily and still reaches every tab', async ({ context, extensionUrl, openTabs }) => {
  test.setTimeout(90_000);
  const observer = await openTabs([]);
  await observer.evaluate(async (urls) => {
    await Promise.all(urls.map((url) => chrome.tabs.create({ url, active: false })));
  }, Array.from({ length: 220 }, (_, i) => dataUrl(`Report ${i + 1}`)));
  await expect
    .poll(() => observer.evaluate(async () => (await chrome.tabs.query({ title: 'Report *' })).length), {
      timeout: 60_000,
    })
    .toBe(220);

  const popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('w');
  const total = await tabCount(observer);
  const rows = popup.locator('#results li');
  await expect(rows).toHaveCount(50); // first chunk only
  await expect(popup.locator('#count')).toHaveText(`${total} tabs`);

  // Scrolling to the bottom renders the next chunk.
  await popup.locator('#results').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(rows).toHaveCount(100);

  // Wrapping up from the first row reaches the very last tab.
  await popup.locator('#results').evaluate((el) => el.scrollTo(0, 0));
  await popup.keyboard.press('ArrowUp');
  await expect(rows).toHaveCount(total);
  await expect(rows.last()).toHaveAttribute('aria-selected', 'true');

  await popup.keyboard.type('report 217');
  await expect(popup.locator('#results li .title').first()).toHaveText('Report 217');
  await popup.keyboard.press('Enter');
  await expect.poll(() => activeTabTitle(observer)).toBe('Report 217');
});

test('multi-word queries match in any order', async ({ context, extensionUrl, openTabs }) => {
  await openTabs(['acme/web – Pull request #42', 'acme/api – Issues', 'Team standup notes']);
  const popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('w');
  await popup.keyboard.type('issues api');
  await expect(popup.locator('#results li .title').first()).toHaveText('acme/api – Issues');
  await popup.locator('#search-input').fill('');
  await popup.keyboard.type('42 web');
  await expect(popup.locator('#results li .title').first()).toHaveText('acme/web – Pull request #42');
});

test('keys typed immediately after opening are not lost', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Notes', 'Gamma Ledger', 'Delta Board']);
  for (const [query, expected] of [
    ['gamma', 'Gamma Ledger'],
    ['delta', 'Delta Board'],
    ['alpha', 'Alpha Notes'],
  ]) {
    const popup = await context.newPage();
    // Don't wait for settings or the tab list: type the whole chord at once.
    await popup.goto(extensionUrl('popup/popup.html'), { waitUntil: 'domcontentloaded' });
    await popup.keyboard.press('w');
    await popup.keyboard.type(query);
    await popup.keyboard.press('Enter');
    await expect.poll(() => activeTabTitle(observer)).toBe(expected);
    await popup.close();
  }
});

test('Shift/Caps Lock and a still-held Ctrl still trigger the binding', async ({ context, extensionUrl }) => {
  for (const chord of ['Shift+W', 'Control+w']) {
    const popup = await openPopup(context, extensionUrl);
    await popup.keyboard.press(chord);
    await expect(popup.locator('#search-view'), chord).toBeVisible();
    await popup.close();
  }
});

test('l returns to the most recently used tab', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Notes', 'Beta Mail', 'Gamma Ledger']);
  await observer.evaluate(async () => {
    const [beta] = await chrome.tabs.query({ title: 'Beta Mail' });
    await chrome.tabs.update(beta.id, { active: true });
  });
  const popup = await openPopup(context, extensionUrl);
  await popup.bringToFront();
  await expect.poll(() => activeTabTitle(observer)).toBe('TabChord');

  await popup.keyboard.press('l');
  await expect.poll(() => activeTabTitle(observer)).toBe('Beta Mail');
});

test('n / p cycle within the current window with wrap-around', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Notes', 'Beta Mail']);
  // Window order: about:blank, Alpha, Beta, observer (options page), popup.
  let popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('p');
  await expect.poll(() => activeTabTitle(observer)).toBe('TabChord shortcuts');

  popup = await openPopup(context, extensionUrl);
  await popup.bringToFront();
  await popup.keyboard.press('n');
  await expect.poll(() => activeTabTitle(observer)).not.toBe('TabChord');
  const first = await observer.evaluate(async () => (await chrome.tabs.query({ currentWindow: true, index: 0 }))[0].title);
  await expect.poll(() => activeTabTitle(observer)).toBe(first);
});

test('c opens a tab and x closes the current one', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Notes']);
  const before = await tabCount(observer);

  let popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('c');
  await expect.poll(() => tabCount(observer)).toBe(before + 2); // popup tab + new tab

  popup = await openPopup(context, extensionUrl);
  await popup.bringToFront();
  // The popup tab is the current tab, so it closes mid-keypress.
  await Promise.all([popup.waitForEvent('close'), popup.keyboard.press('x').catch(() => {})]);
  await expect.poll(() => tabCount(observer)).toBe(before + 2);
});

test('errors are shown while searching', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Doomed Tab', 'Alpha Notes']);
  const popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('w');
  await popup.keyboard.type('doomed');
  await expect(popup.locator('#results li .title').first()).toHaveText('Doomed Tab');

  await observer.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ title: 'Doomed Tab' });
    await chrome.tabs.remove(tab.id);
  });
  await popup.keyboard.press('Enter');
  await expect(popup.locator('#status')).toBeVisible();
  await expect(popup.locator('#status')).toHaveClass(/error/);
  expect(await popup.evaluate(() => document.documentElement.dataset.closed)).toBeUndefined();
  await expect(popup.locator('#search-view')).toBeVisible();
});

test('Ctrl+X / Shift+Delete close the highlighted tab and keep searching', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Stale Jira 1', 'Stale Jira 2', 'Stale Jira 3', 'Keep Me']);
  const before = await tabCount(observer);
  const popup = await openPopup(context, extensionUrl);
  await popup.keyboard.press('w');
  await popup.keyboard.type('stale jira');
  const titles = popup.locator('#results li .title');
  await expect(titles).toHaveCount(3);

  await popup.keyboard.press('ArrowDown'); // highlight the 2nd result
  const second = await titles.nth(1).textContent();
  await popup.keyboard.press('Control+x');
  await expect(titles).toHaveCount(2);
  await expect(titles).not.toContainText([second]);
  await expect(popup.locator('#results li').nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(popup.locator('#status')).toHaveText(`Closed "${second}"`);

  await popup.keyboard.press('Shift+Delete');
  await popup.keyboard.press('Control+x');
  await expect(titles).toHaveCount(0);
  await expect(popup.locator('#empty')).toBeVisible();
  await expect.poll(() => tabCount(observer)).toBe(before - 3 + 1); // +1 popup tab
  expect(await popup.evaluate(() => document.documentElement.dataset.closed)).toBeUndefined();
});
