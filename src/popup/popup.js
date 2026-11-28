import { api } from '../lib/browser.js';
import { rankTabs } from '../lib/fuzzy.js';
import { ACTIONS, keyFromEvent, resolveKey } from '../lib/keymap.js';
import { loadSettings } from '../lib/settings.js';
import * as tabs from '../lib/tabs.js';

// All matches are ranked, but rows are rendered lazily in chunks: building a
// few hundred rows per keystroke is the main cost with many tabs open.
const RENDER_CHUNK = 50;
const $ = (selector) => document.querySelector(selector);

const state = {
  mode: 'prefix', // 'prefix' | 'search'
  keymap: null, // null until settings load; keys pressed before then are queued
  pendingEvents: [],
  tabsLoaded: false,
  pendingEnter: false, // Enter pressed in search before the tab list arrived
  busy: false, // an action is running; ignore further keys
  allTabs: [],
  activeTabId: undefined,
  results: [],
  rendered: 0, // how many of `results` have DOM rows
  selected: 0,
};

const TAB_ACTIONS = {
  last: tabs.switchToLastUsed,
  next: () => tabs.cycleTab(1),
  prev: () => tabs.cycleTab(-1),
  new: tabs.openNewTab,
  close: tabs.closeCurrentTab,
};

const prefixKey = (event) => keyFromEvent(event, { allowCtrl: true });

// Listen immediately so a fast "prefix, w, query, Enter" isn't lost while settings load.
document.addEventListener('keydown', onKeyDown);
$('#settings-button').addEventListener('click', openSettings);
$('#search-input').addEventListener('input', () => updateResults());
$('#results').addEventListener('scroll', (event) => {
  const list = event.currentTarget;
  if (list.scrollTop + list.clientHeight > list.scrollHeight - 200) renderRows(state.rendered + RENDER_CHUNK);
});
$('#results').addEventListener('click', (event) => {
  const item = event.target.closest('li[data-index]');
  if (item) activateResult(Number(item.dataset.index));
});

init().catch((error) => showStatus(error.message, true));

async function init() {
  const settings = await loadSettings();
  state.keymap = settings.keymap;
  renderHints();
  if (settings.startInSearch) enterSearch();
  replay(state.pendingEvents.splice(0));
}

/** Replays keys pressed before settings loaded, in order. */
function replay(events) {
  for (const [i, event] of events.entries()) {
    if (state.busy) return; // an action already took over; drop the rest
    if (state.mode === 'search') {
      replayIntoSearch(events.slice(i));
      return;
    }
    const key = prefixKey(event);
    if (key) handlePrefixKey(key);
  }
}

function replayIntoSearch(events) {
  const input = $('#search-input');
  for (const event of events) {
    if (event.key === 'Enter') {
      updateResults();
      requestActivate();
      return;
    }
    if (event.key === 'Backspace') input.value = input.value.slice(0, -1);
    else if (keyFromEvent(event)) input.value += event.key;
  }
  updateResults();
}

function onKeyDown(event) {
  if (event.key === 'Escape') {
    window.close();
    return;
  }
  if (state.busy) {
    event.preventDefault();
    return;
  }
  if (state.mode === 'search') {
    handleSearchKey(event);
    return;
  }
  if (event.repeat) return; // e.g. the prefix key still held down
  event.preventDefault();
  if (!state.keymap) {
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
    state.pendingEvents.push({ key, ctrlKey, metaKey, altKey, shiftKey });
    return;
  }
  const key = prefixKey(event);
  if (key) handlePrefixKey(key);
}

function handlePrefixKey(key) {
  const match = resolveKey(state.keymap, key);
  if (!match) {
    showStatus(`Nothing bound to "${key}"`, true);
  } else if (match.type === 'jump') {
    run(() => tabs.jumpToTab(match.index));
  } else if (match.id === 'search') {
    enterSearch();
  } else if (match.id === 'settings') {
    openSettings();
  } else {
    run(TAB_ACTIONS[match.id]);
  }
}

async function run(action) {
  state.busy = true;
  try {
    await action();
    window.close();
  } catch (error) {
    state.busy = false;
    showStatus(error.message, true);
  }
}

function openSettings() {
  run(() => api.runtime.openOptionsPage());
}

function showStatus(message, isError = false) {
  const status = $('#status');
  status.textContent = message;
  status.classList.toggle('error', isError);
  $('#brand').hidden = Boolean(message);
}

// 20x20 stroke icons for the action list.
const ICONS = {
  search: 'M8.5 3a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M13 13l4 4',
  last: 'M8 5L4 9l4 4M4 9h8a4 4 0 0 1 0 8h-1',
  next: 'M4 10h12M11 5l5 5-5 5',
  prev: 'M16 10H4M9 5l-5 5 5 5',
  new: 'M10 4v12M4 10h12',
  close: 'M5 5l10 10M15 5L5 15',
  settings: 'M10 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2',
  jump: 'M7 3l-2 14M15 3l-2 14M3.5 7.5h14M2.5 12.5h14',
  page: 'M5.5 2.5h6l3.5 3.5v11.5h-9.5zM11.5 2.5v3.5h3.5',
};

function icon(name, className = 'action-glyph') {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  const wrap = document.createElement('span');
  wrap.className = className;
  wrap.append(svg);
  return wrap;
}

function renderHints() {
  const rows = ACTIONS.map(({ id, label }) => hintRow(id, label, state.keymap[id]));
  rows.push(hintRow('jump', 'Jump to tab N', '1–9', { clickable: false }));
  $('#hints').replaceChildren(...rows);
}

function hintRow(id, label, key, { clickable = true } = {}) {
  const li = document.createElement('li');
  li.className = 'row';
  if (clickable) {
    li.addEventListener('click', () => !state.busy && handlePrefixKey(key));
  } else {
    li.style.cursor = 'default';
  }
  const text = document.createElement('span');
  text.className = 'label';
  text.textContent = label;
  const kbd = document.createElement('kbd');
  kbd.textContent = key;
  li.append(icon(id), text, kbd);
  return li;
}

// ---- Search mode -----------------------------------------------------------

async function enterSearch() {
  state.mode = 'search';
  document.body.dataset.mode = 'search';
  showStatus('');
  $('#prefix-view').hidden = true;
  $('#search-view').hidden = false;
  $('#search-input').focus();

  try {
    const [allTabs, current] = await Promise.all([tabs.getAllTabs(), tabs.getCurrentTab()]);
    state.allTabs = allTabs;
    state.activeTabId = current?.id;
    state.currentWindowId = current?.windowId;
    // "Window 2" badges only make sense with more than one window.
    const windowIds = [...new Set(allTabs.map((t) => t.windowId))].sort((a, b) => a - b);
    state.windowNumbers = windowIds.length > 1 ? new Map(windowIds.map((id, i) => [id, i + 1])) : new Map();
    state.tabsLoaded = true;
    updateResults();
    if (state.pendingEnter) activateResult(state.selected);
  } catch (error) {
    showStatus(error.message, true);
  }
}

/** Re-ranks for the current query. `keepSelection` keeps the cursor position (clamped). */
function updateResults({ keepSelection = false } = {}) {
  const query = $('#search-input').value;
  state.results = rankTabs(query, state.allTabs, state.activeTabId);
  state.selected = keepSelection ? Math.min(state.selected, Math.max(0, state.results.length - 1)) : 0;
  state.rendered = 0;
  $('#results').replaceChildren();
  renderRows(Math.max(RENDER_CHUNK, state.selected + 1));
  $('#results').scrollTop = 0;

  const count = state.results.length;
  $('#section-title').textContent = query.trim() ? 'Tabs' : 'Recently used';
  $('#section-count').textContent = state.tabsLoaded ? String(count) : '';
  $('#search-input').setAttribute('aria-expanded', String(count > 0));
  $('#empty').hidden = !state.tabsLoaded || count > 0;
  if (state.tabsLoaded) $('#count').textContent = `${count} tab${count === 1 ? '' : 's'}`;
  updateSelection();
}

/** Appends DOM rows until at least `upTo` results are rendered. */
function renderRows(upTo) {
  const end = Math.min(state.results.length, upTo);
  if (end <= state.rendered) return;
  const rows = [];
  for (let i = state.rendered; i < end; i++) rows.push(renderResult(state.results[i], i));
  $('#results').append(...rows);
  state.rendered = end;
}

function handleSearchKey(event) {
  const { key, ctrlKey, shiftKey } = event;
  if (key === 'ArrowDown' || (ctrlKey && key === 'j') || (key === 'Tab' && !shiftKey)) {
    moveSelection(1);
  } else if (key === 'ArrowUp' || (ctrlKey && key === 'k') || (key === 'Tab' && shiftKey)) {
    moveSelection(-1);
  } else if (key === 'Enter') {
    requestActivate();
  } else if ((ctrlKey && key.toLowerCase() === 'x') || (shiftKey && key === 'Delete')) {
    closeSelected();
  } else {
    return;
  }
  event.preventDefault();
}

function requestActivate() {
  if (state.tabsLoaded) activateResult(state.selected);
  else state.pendingEnter = true;
}

function moveSelection(delta) {
  const count = state.results.length;
  if (count === 0) return;
  state.selected = (state.selected + delta + count) % count;
  renderRows(state.selected + 1);
  updateSelection();
}

/** Moves aria-selected from the previous row to the current one (O(1), not a full scan). */
function updateSelection() {
  const input = $('#search-input');
  $('#results [aria-selected="true"]')?.setAttribute('aria-selected', 'false');
  const item = document.getElementById(`result-${state.selected}`);
  if (!item || state.results.length === 0) {
    input.removeAttribute('aria-activedescendant');
    return;
  }
  item.setAttribute('aria-selected', 'true');
  input.setAttribute('aria-activedescendant', item.id);
  item.scrollIntoView({ block: 'nearest' });
}

/** Closes the highlighted tab and keeps the search open for the next one. */
async function closeSelected() {
  const result = state.results[state.selected];
  if (!result) return;
  try {
    await tabs.closeTab(result.tab);
    state.allTabs = state.allTabs.filter((t) => t.id !== result.tab.id);
    updateResults({ keepSelection: true });
    showStatus(`Closed "${result.tab.title || result.tab.url}"`);
  } catch (error) {
    showStatus(error.message, true);
  }
}

function activateResult(index) {
  const result = state.results[index];
  if (result) run(() => tabs.activateTab(result.tab));
}

/** Short origin for the subtitle: "github.com", "chrome://settings", "data:". */
function displayHost(url = '') {
  try {
    const { protocol, host } = new URL(url);
    if (protocol === 'http:' || protocol === 'https:') return host;
    return host ? `${protocol}//${host}` : protocol;
  } catch {
    return url;
  }
}

function badge(text) {
  const el = document.createElement('span');
  el.className = 'badge';
  el.textContent = text;
  return el;
}

function renderResult({ tab, titleIndices, urlIndices }, index) {
  const li = document.createElement('li');
  li.className = 'row';
  li.id = `result-${index}`;
  li.dataset.index = index;
  li.setAttribute('role', 'option');
  li.setAttribute('aria-selected', 'false');

  const fallback = () => icon('page', 'favicon favicon-fallback');
  let favicon = fallback();
  if (/^(https?|data):/.test(tab.favIconUrl ?? '')) {
    favicon = document.createElement('img');
    favicon.className = 'favicon';
    favicon.alt = '';
    favicon.src = tab.favIconUrl;
    favicon.addEventListener('error', () => favicon.replaceWith(fallback()), { once: true });
  }

  const main = document.createElement('span');
  main.className = 'row-main';
  const title = document.createElement('span');
  title.className = 'title';
  title.append(highlight(tab.title || tab.url || 'Untitled', titleIndices));
  const subtitle = document.createElement('span');
  subtitle.className = 'subtitle';
  // Show the full URL only when the match is in it; otherwise just the host.
  subtitle.append(urlIndices.length ? highlight(tab.url ?? '', urlIndices) : displayHost(tab.url));
  main.append(title, subtitle);

  const accessories = document.createElement('span');
  accessories.className = 'accessories';
  if (tab.id === state.activeTabId) accessories.append(badge('Current'));
  const windowNumber = state.windowNumbers?.get(tab.windowId);
  if (windowNumber && tab.windowId !== state.currentWindowId) accessories.append(badge(`Window ${windowNumber}`));

  li.append(favicon, main, accessories);
  return li;
}

/** Builds text nodes with <mark> around matched characters (no innerHTML). */
function highlight(text, indices) {
  const fragment = document.createDocumentFragment();
  const matched = new Set(indices);
  let i = 0;
  while (i < text.length) {
    const isMatch = matched.has(i);
    let end = i + 1;
    while (end < text.length && matched.has(end) === isMatch) end++;
    const chunk = text.slice(i, end);
    if (isMatch) {
      const mark = document.createElement('mark');
      mark.textContent = chunk;
      fragment.append(mark);
    } else {
      fragment.append(chunk);
    }
    i = end;
  }
  return fragment;
}
