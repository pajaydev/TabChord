# TabChord

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/fplflfedeckcoiabdcbhmbehnbkamabp?label=Chrome%20Web%20Store)](https://chromewebstore.google.com/detail/fplflfedeckcoiabdcbhmbehnbkamabp) [![Firefox Add-ons](https://img.shields.io/amo/v/tabchord?label=Firefox%20Add-ons)](https://addons.mozilla.org/firefox/addon/tabchord/)

**A tmux-style tab switcher for Chrome and Firefox.** Press a prefix key, then one key, to search, flip, jump to, open or close tabs, without touching the mouse.

![TabChord demo: prefix key, fuzzy search, last-used and jump-to-tab](docs/demo.gif)

## Install

### Chrome, Edge, Brave, Arc

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/fplflfedeckcoiabdcbhmbehnbkamabp)**

Then press **Ctrl+A** (Alt+A on Windows/Linux) on any tab. If nothing happens, another extension may already use that shortcut: set one at `chrome://extensions/shortcuts`.

### Firefox

**[Install from Firefox Add-ons](https://addons.mozilla.org/firefox/addon/tabchord/)**

Then press **Ctrl+A** (Alt+A on Windows/Linux) on any tab. To change it: `about:addons` → ⚙ → **Manage Extension Shortcuts**.

## Usage

Press the prefix: **Ctrl+A** on macOS, **Alt+A** on Windows/Linux. Then press one key:

| Key | Action |
| --- | --- |
| `w` | Search all tabs in all windows |
| `l` | Last used tab |
| `1`–`9` | Jump to tab N (`9` = last) |
| `n` / `p` | Next / previous tab |
| `c` | New tab |
| `x` | Close current tab |
| `,` | Settings |

**In search:** type to filter, `↑`/`↓` to move, `Enter` to switch, `Ctrl+X` to close the highlighted tab. Words match in any order, against the title or URL. An empty search lists tabs most-recently-used first, so `prefix` → `w` → `Enter` flips to your previous tab.

**Customize:**
- Follow-up keys: rebind them in settings (`prefix` → `,`).
- Prefix key: the browser owns it. Change it at `chrome://extensions/shortcuts`, or in Firefox at `about:addons` → ⚙ → **Manage Extension Shortcuts**.

## Why TabChord

- **Works on every page**, including `chrome://` pages, PDFs and the Web Store, where content-script extensions can't run.
- **Private:** only the `tabs` and `storage` permissions. It never reads page content and collects no data ([privacy policy](PRIVACY.md)).
- **More than search:** one prefix for search, last-tab toggle, jump-to-N, next/prev, new and close.
- **Chrome and Firefox.** Requires Chrome 121+ or Firefox 115+.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and project layout.

## License

[MIT](LICENSE)
