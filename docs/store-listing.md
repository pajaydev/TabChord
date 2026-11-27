# Store listing copy

Paste-ready text for the Chrome Web Store and Firefox Add-ons (AMO) forms.

## Name

TabChord – tmux-style Tab Switcher

(Comes from `name` in `src/manifest.json`; `short_name` is "TabChord".)

## Summary (≤132 chars)

Keyboard-first tab switcher with tmux-style prefix keys: Ctrl+A (or Alt+A), then w to fuzzy-search every tab.

## GitHub repo description and topics

- Description: Keyboard-first tab switcher for Chrome & Firefox with tmux-style prefix keys and fuzzy tab search.
- Topics: `chrome-extension`, `firefox-addon`, `tab-switcher`, `tmux`, `keyboard-shortcuts`, `fuzzy-search`, `productivity`

## Category

Chrome: Productivity → Tools ("Workflow & Planning" also fits). AMO: Tabs.

## Description

Switch tabs without touching the mouse.

Press a prefix key (Ctrl+A on macOS, Alt+A on Windows/Linux, rebindable), then one follow-up key:

• w – fuzzy-search every tab in every window by title or URL
• l – jump back to the last tab you used
• n / p – next / previous tab
• 1–9 – jump straight to tab N
• c – new tab
• x – close the current tab
• , – shortcut settings

Search is fast and forgiving: words match in any order, against the title or the URL, and with an empty query your tabs are listed most-recently-used first, so prefix → w → Enter flips to your previous tab.

Every follow-up key can be rebound. You can also skip the follow-up key and open straight into search.

Works on every page, including browser settings pages and PDFs. Asks only for the tabs and storage permissions, never reads page content, and collects no data.

Open source (MIT).

## Single purpose (Chrome)

Lets users search, switch to, open and close browser tabs from the keyboard via a prefix-key shortcut.

## Permission justifications (Chrome)

- **tabs**: Needed to read tab titles and URLs so the user can search their open tabs, and to switch to, open, or close a tab when they choose one. This data is only used locally inside the popup and is never stored or transmitted.
- **storage**: Saves the user's custom key bindings and preferences (with `storage.sync`, so they follow the user's browser profile).

## Data usage disclosures (Chrome)

- Data collected: none. Leave all data-type boxes unchecked. Tab titles and URLs are only processed locally and are never collected, so they don't count as "collected" data.
- Certify: not sold to third parties, not used for unrelated purposes, not used for creditworthiness/lending.
- Remote code: No, I am not using remote code.
- Privacy policy URL: link to `PRIVACY.md` on GitHub.

## Assets

- Store icon: `src/icons/icon-128.png`
- Screenshots: 1280×800 or 640×400 PNG/JPEG, at least 1 (up to 5)
- Small promo tile: 440×280
- Optional: YouTube demo link
