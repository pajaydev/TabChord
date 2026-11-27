# TabChord

![TabChord demo: prefix key, fuzzy search, last-used and jump-to-tab](docs/demo.gif)

**A tmux-style tab switcher for Chrome and Firefox.** Press a prefix key, then one follow-up key, to fuzzy-search, flip, jump to, open or close tabs without touching the mouse.

Press the prefix (default **Ctrl+A** on macOS, **Alt+A** elsewhere), then:

| Key   | Action                                    |
| ----- | ----------------------------------------- |
| `w`   | Fuzzy-search all tabs (title + URL)       |
| `l`   | Last used tab                             |
| `n`/`p` | Next / previous tab                     |
| `c`   | New tab                                   |
| `x`   | Close current tab                         |
| `1–9` | Jump to tab N (`9` = last tab)            |
| `,`   | Shortcut settings                         |
| `Esc` | Cancel                                    |

In search: type to filter, `↑`/`↓` (or `Tab`, `Ctrl+J`/`Ctrl+K`) to move, `Enter` to switch. Search covers every window; space-separated words match in any order (`issues api`), against the title or the URL (query strings are ignored). With an empty query, tabs are listed most-recently-used first, so `prefix → w → Enter` toggles to your previous tab.

Follow-up keys also work if you're still holding Ctrl from the prefix (`C-a C-w`, tmux-style), and with Shift / Caps Lock on.

### Why not Chrome's built-in tab search or Vimium?

Chrome's tab search (`Ctrl/Cmd+Shift+A`) is search only. Vimium-style extensions need access to every page and don't run on `chrome://` pages, PDFs or the Web Store. TabChord gives you one chord for search, last-tab toggle, jump-to-N, next/prev, new and close; it works on every page, in Chrome and Firefox, and reads none of your page content.

All follow-up keys can be rebound in the settings popup (gear icon, or `prefix → ,`). There's also an option to skip the follow-up key and open straight into search.

## Install (development)

**Chrome / Edge / Brave:** open `chrome://extensions`, enable *Developer mode*, click *Load unpacked*, and pick the `src/` folder.

**Firefox:** open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on…*, and pick `src/manifest.json`.

### Changing the prefix key

Browsers own extension shortcuts, so the prefix key is changed on the browser's page (the settings popup links to it):

- Chrome: `chrome://extensions/shortcuts`
- Firefox: `about:addons` → ⚙ → *Manage Extension Shortcuts*

> On Windows/Linux, `Ctrl+A` is select-all, so it isn't the default there. You can still bind it if you like.

## Known limitations

- The prefix key is a browser extension shortcut, so the browser decides which combos are allowed (some, like `Ctrl+T`, are reserved). It needs focus in a browser window.
- The search list shows at most 200 tabs at once; keep typing to narrow it down.
- Requires Chrome 121+ (for tab recency) or Firefox 115+.

## Development

```sh
npm install          # uses the public npm registry (see .npmrc)
npm test             # unit tests (node:test, no browser)
npm run test:e2e     # Playwright: loads the extension in Chromium (incl. 200+ tabs, multi-window)
npm run lint:firefox # web-ext lint for Firefox compatibility
npm run build        # zips src/ into dist/tabchord.zip
npm run icons        # renders src/icons/*.svg to the PNG sizes in the manifest
npm run demo         # re-records docs/demo.gif (needs ffmpeg; opens a Chrome window)
```

No build step or runtime dependencies: the extension is plain ES modules in `src/`.

```
src/
  manifest.json       MV3 manifest (Chrome + Firefox)
  lib/
    keymap.js         action list, key validation, key → action (pure)
    fuzzy.js          fuzzy matcher + tab ranking (pure)
    tab-select.js     next/prev/jump/last-used selection (pure)
    tabs.js           tabs/windows API wrappers
    settings.js       storage.sync load/save
    browser.js        chrome/browser namespace shim
  popup/              prefix view + search view
  options/            shortcut settings
  styles/base.css     shared theme (light/dark)
  icons/              icon.svg (+ simplified icon-16.svg) and rendered PNGs
test/
  unit/               logic tests
  e2e/                Playwright tests against the real extension
```

### Design notes

- **No background script.** The prefix shortcut is `_execute_action`, which opens the popup directly. That keeps it working on every page, including `chrome://` pages and PDFs where content scripts can't run.
- **Keys pressed while the popup is loading are buffered**, including Enter, so a fast `prefix, w, query, Enter` switches to the right tab instead of being dropped.
- **Permissions:** only `tabs` (to read titles/URLs) and `storage` (to sync settings). Search results are rendered with DOM text nodes, never `innerHTML`.

## Privacy

TabChord collects no data. See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
