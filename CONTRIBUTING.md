# Contributing

Issues and pull requests are welcome.

## Setup

```sh
git clone https://github.com/pajaydev/TabChord.git
cd TabChord
npm install
```

Then load `src/` as an unpacked extension (Chrome: `chrome://extensions` → Developer mode → Load unpacked; Firefox: `about:debugging` → Load Temporary Add-on → `src/manifest.json`). After editing, reload the extension from the same page.

There's no build step and no runtime dependencies: the extension is plain ES modules in `src/`.

## Scripts

```sh
npm test               # unit tests (node:test, no browser)
npm run test:e2e       # Playwright: drives the real extension in Chromium (200+ tabs, multi-window)
npm run lint:firefox   # web-ext lint for Firefox compatibility
npm run build          # zips src/ into dist/tabchord.zip (what gets uploaded to the stores)
npm run icons          # renders src/icons/*.svg to the PNG sizes in the manifest
npm run demo           # re-records docs/demo.gif (needs ffmpeg; opens a Chrome window)
npm run store-assets   # renders store screenshots + promo tile into docs/store/
```

Please run `npm test` and `npm run test:e2e` before opening a pull request. CI runs the unit tests, the Firefox lint and the build; the e2e tests run locally only (they need a real Chromium).

## Layout

```
src/
  manifest.json     MV3 manifest (Chrome + Firefox)
  lib/
    keymap.js       action list, key validation, key → action (pure)
    fuzzy.js        fuzzy matcher + tab ranking (pure)
    tab-select.js   next/prev/jump/last-used selection (pure)
    tabs.js         tabs/windows API wrappers
    settings.js     storage.sync load/save
    browser.js      chrome/browser namespace shim
  popup/            prefix view + search view
  options/          settings page
  styles/base.css   shared theme (light/dark)
  icons/            icon.svg, simplified icon-16.svg, rendered PNGs
test/
  unit/             logic tests
  e2e/              Playwright tests against the real extension
scripts/
  demo/             demo stage, GIF recorder, store-asset renderer
  icons/            icon renderer
docs/               demo GIF, store assets and listing copy
```

## Design notes

- **No background script.** The prefix is the `_execute_action` command, which opens the popup directly. That keeps it working on every page, including `chrome://` pages and PDFs where content scripts can't run.
- **Keys typed while the popup loads are buffered**, including Enter, so a fast `prefix, w, query, Enter` lands on the right tab.
- **Minimal permissions:** `tabs` (titles/URLs for search) and `storage` (settings). Results are rendered with DOM text nodes, never `innerHTML`.
- **Fast with many tabs:** every tab is ranked on each keystroke, but result rows are rendered lazily in chunks of 50 as you scroll or arrow down.
- **Known limits:** the browser decides which prefix combos are allowed (e.g. `Ctrl+T` is reserved).

## Releasing

1. Bump `version` in `src/manifest.json` and `package.json`.
2. `npm run build`, then attach `dist/tabchord.zip` to a GitHub release named `vX.Y.Z` (the README's download link points at the latest release's `tabchord.zip`).
3. Upload the same zip to the Chrome Web Store and Firefox Add-ons. Listing copy is in `docs/store-listing.md`; images are in `docs/store/`.
