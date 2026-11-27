import { api } from '../lib/browser.js';
import { rankTabs } from '../lib/fuzzy.js';
import { ACTIONS, keyFromEvent, resolveKey } from '../lib/keymap.js';
import { loadSettings } from '../lib/settings.js';
import * as tabs from '../lib/tabs.js';

// Rendering is cheap, but a list longer than this is useless without typing.
const MAX_RESULTS = 200;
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
  totalMatches: 0,
  results: [],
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
}

function renderHints() {
  const items = ACTIONS.map(({ id, label }) => hint(state.keymap[id], label));
  items.push(hint('1–9', 'Jump to tab N'), hint('Esc', 'Cancel'));
  $('#hints').replaceChildren(...items);
}

function hint(key, label) {
  const li = document.createElement('li');
  const kbd = document.createElement('kbd');
  kbd.textContent = key;
  li.append(kbd, label);
  return li;
}

// ---- Search mode -----------------------------------------------------------

async function enterSearch() {
  state.mode = 'search';
  showStatus('');
  $('#prefix-view').hidden = true;
  $('#search-view').hidden = false;
  $('#search-input').focus();

  try {
    const [allTabs, current] = await Promise.all([tabs.getAllTabs(), tabs.getCurrentTab()]);
    state.allTabs = allTabs;
    state.activeTabId = current?.id;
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
  const ranked = rankTabs(query, state.allTabs, state.activeTabId);
  state.totalMatches = ranked.length;
  state.results = ranked.slice(0, MAX_RESULTS);
  state.selected = keepSelection ? Math.min(state.selected, Math.max(0, state.results.length - 1)) : 0;
  $('#results').replaceChildren(...state.results.map(renderResult));
  $('#search-input').setAttribute('aria-expanded', String(state.results.length > 0));

  const hidden = state.totalMatches - state.results.length;
  $('#more').hidden = hidden <= 0;
  $('#more').textContent = `${hidden} more tab${hidden === 1 ? '' : 's'}. Keep typing to narrow down.`;
  $('#empty').hidden = !state.tabsLoaded || state.results.length > 0;
  if (state.tabsLoaded) {
    $('#count').textContent = `${state.totalMatches} tab${state.totalMatches === 1 ? '' : 's'}`;
  }
  updateSelection();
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
  updateSelection();
}

function updateSelection() {
  const input = $('#search-input');
  input.removeAttribute('aria-activedescendant');
  for (const item of $('#results').children) {
    const isSelected = Number(item.dataset.index) === state.selected;
    item.setAttribute('aria-selected', String(isSelected));
    if (isSelected) {
      input.setAttribute('aria-activedescendant', item.id);
      item.scrollIntoView({ block: 'nearest' });
    }
  }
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

function renderResult({ tab, titleIndices, urlIndices }, index) {
  const li = document.createElement('li');
  li.id = `result-${index}`;
  li.dataset.index = index;
  li.setAttribute('role', 'option');

  const icon = document.createElement('img');
  icon.className = 'favicon';
  icon.alt = '';
  if (/^(https?|data):/.test(tab.favIconUrl ?? '')) {
    icon.src = tab.favIconUrl;
    icon.addEventListener('error', () => (icon.style.visibility = 'hidden'));
  } else {
    icon.style.visibility = 'hidden';
  }

  const title = document.createElement('div');
  title.className = 'title';
  title.append(highlight(tab.title || tab.url || 'Untitled', titleIndices));

  const url = document.createElement('div');
  url.className = 'url';
  url.append(highlight(tab.url ?? '', urlIndices));

  li.append(icon, title, url);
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
