import { activeTabTitle, expect, test } from './fixtures.js';

// The real popup can't be opened from automation, so these tests load
// popup.html in a tab. Everything except the browser-level prefix shortcut
// behaves the same.

test('prefix view lists the follow-up keys', async ({ context, extensionUrl }) => {
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  const keyFor = (label) => popup.locator('#hints li', { hasText: label }).locator('kbd');
  await expect(keyFor('Search tabs')).toHaveText('w');
  await expect(keyFor('Last used tab')).toHaveText('l');
  await expect(keyFor('Jump to tab N')).toHaveText('1–9');
});

test('w → fuzzy search → Enter switches to the matching tab', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['Alpha Docs', 'Beta Mail', 'Gamma News']);
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));

  await popup.keyboard.press('w');
  await expect(popup.locator('#search-view')).toBeVisible();
  await expect(popup.locator('#search-input')).toBeFocused();

  await popup.keyboard.type('bmail');
  const top = popup.locator('#results li').first();
  await expect(top.locator('.title')).toHaveText('Beta Mail');
  await expect(top.locator('.title mark')).toHaveText(['B', 'Mail']);
  await expect(top).toHaveAttribute('aria-selected', 'true');
  await expect(popup.locator('#results li .title')).not.toContainText(['Alpha Docs']);

  await popup.keyboard.press('Enter');
  await expect.poll(() => activeTabTitle(observer)).toBe('Beta Mail');
});

test('arrow keys move the selection', async ({ context, extensionUrl, openTabs }) => {
  await openTabs(['One', 'Two', 'Three']);
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await popup.keyboard.press('w');

  const selected = popup.locator('#results li[aria-selected="true"]');
  await expect(selected).toHaveCount(1);
  const first = await selected.textContent();
  await popup.keyboard.press('ArrowDown');
  await expect(selected).not.toHaveText(first);
  await popup.keyboard.press('ArrowUp');
  await expect(selected).toHaveText(first);
});

test('digit keys jump to the Nth tab', async ({ context, extensionUrl, openTabs }) => {
  const observer = await openTabs(['First', 'Second']);
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));

  // Tab 1 is Playwright's initial about:blank; tab 2 is "First".
  await popup.keyboard.press('2');
  await expect.poll(() => activeTabTitle(observer)).toBe('First');
});

test('action rows are clickable', async ({ context, extensionUrl }) => {
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await popup.locator('#hints li', { hasText: 'Search tabs' }).click();
  await expect(popup.locator('#search-view')).toBeVisible();
  await expect(popup.locator('body')).toHaveAttribute('data-mode', 'search');
});

test('unbound keys show a message instead of acting', async ({ context, extensionUrl }) => {
  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await popup.keyboard.press('z');
  await expect(popup.locator('#status')).toHaveText('Nothing bound to "z"');
});

test('settings: rebinding a key is saved and used by the popup', async ({ context, extensionUrl }) => {
  const options = await context.newPage();
  await options.goto(extensionUrl('options/options.html'));

  await options.locator('#key-search').focus();
  await options.keyboard.press('s');
  await expect(options.locator('#key-search')).toHaveValue('s');
  await options.locator('#save').click();
  await expect(options.locator('#saved')).toHaveText('Saved');

  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await expect(popup.locator('#hints li', { hasText: 'Search tabs' }).locator('kbd')).toHaveText('s');
  await popup.keyboard.press('s');
  await expect(popup.locator('#search-view')).toBeVisible();
});

test('settings: duplicate keys are rejected', async ({ context, extensionUrl }) => {
  const options = await context.newPage();
  await options.goto(extensionUrl('options/options.html'));

  await options.locator('#key-next').focus();
  await options.keyboard.press('w');
  await expect(options.locator('#errors')).toContainText('"w" is already used by Search tabs');
  await expect(options.locator('#key-next')).toHaveAttribute('aria-invalid', 'true');
  await expect(options.locator('#save')).toBeDisabled();

  await options.locator('#reset').click();
  await expect(options.locator('#errors li')).toHaveCount(0);
  await expect(options.locator('#save')).toBeEnabled();
});

test('settings: "open straight into search" skips the prefix view', async ({ context, extensionUrl }) => {
  const options = await context.newPage();
  await options.goto(extensionUrl('options/options.html'));
  await options.locator('#start-in-search').check();
  await options.locator('#save').click();
  await expect(options.locator('#saved')).toHaveText('Saved');

  const popup = await context.newPage();
  await popup.goto(extensionUrl('popup/popup.html'));
  await expect(popup.locator('#search-view')).toBeVisible();
  await expect(popup.locator('#prefix-view')).toBeHidden();
});
