import { api } from '../lib/browser.js';
import { ACTIONS, DEFAULT_KEYMAP, isAssignableKey, keyFromEvent, validateKeymap } from '../lib/keymap.js';
import { loadSettings, saveSettings } from '../lib/settings.js';

const $ = (selector) => document.querySelector(selector);
let keymap = { ...DEFAULT_KEYMAP };

// Wire up listeners synchronously; the fieldset stays disabled until init finishes.
$('#keymap-rows').addEventListener('keydown', onKeyInput);
$('#change-prefix').addEventListener('click', openShortcutSettings);
$('#reset').addEventListener('click', () => {
  keymap = { ...DEFAULT_KEYMAP };
  renderRows();
  validate();
});
$('#settings-form').addEventListener('submit', onSave);
$('#settings-form').addEventListener('input', () => ($('#saved').textContent = ''));

init().catch((error) => showErrors([{ message: `Couldn't load settings: ${error.message}` }]));
showPrefixShortcut();

async function init() {
  const settings = await loadSettings();
  keymap = settings.keymap;
  $('#start-in-search').checked = settings.startInSearch;
  renderRows();
  validate();
  $('#settings-fields').disabled = false;
}

function renderRows() {
  const rows = ACTIONS.map(({ id, label }) => {
    const tr = document.createElement('tr');
    const labelCell = document.createElement('td');
    const inputCell = document.createElement('td');
    const input = document.createElement('input');
    input.className = 'key-input';
    input.id = `key-${id}`;
    input.dataset.action = id;
    input.value = keymap[id];
    input.readOnly = true;
    input.setAttribute('aria-label', `Key for ${label}`);
    const labelEl = document.createElement('label');
    labelEl.htmlFor = input.id;
    labelEl.textContent = label;
    labelCell.append(labelEl);
    inputCell.append(input);
    tr.append(labelCell, inputCell);
    return tr;
  });
  $('#keymap-rows').replaceChildren(...rows);
}

function onKeyInput(event) {
  const input = event.target.closest('.key-input');
  if (!input || event.key === 'Tab') return; // keep Tab for navigation
  event.preventDefault();
  const key = keyFromEvent(event);
  if (!key) return;
  if (!isAssignableKey(key)) {
    showErrors([{ action: input.dataset.action, message: 'Digits are reserved for jumping to tabs.' }]);
    return;
  }
  input.value = key;
  keymap[input.dataset.action] = key;
  $('#saved').textContent = '';
  validate();
}

function validate() {
  const errors = validateKeymap(keymap);
  showErrors(errors);
  $('#save').disabled = errors.length > 0;
  return errors;
}

function showErrors(errors) {
  const invalid = new Set(errors.map((e) => e.action));
  for (const input of document.querySelectorAll('.key-input')) {
    input.setAttribute('aria-invalid', String(invalid.has(input.dataset.action)));
  }
  $('#errors').replaceChildren(
    ...errors.map(({ message }) => {
      const li = document.createElement('li');
      li.textContent = message;
      return li;
    }),
  );
}

async function onSave(event) {
  event.preventDefault();
  if (validate().length) return;
  try {
    await saveSettings({ keymap, startInSearch: $('#start-in-search').checked });
    $('#saved').textContent = 'Saved';
  } catch (error) {
    showErrors([{ message: error.message }]);
  }
}

async function showPrefixShortcut() {
  const commands = await api.commands.getAll();
  const prefix = commands.find((c) => c.name === '_execute_action');
  $('#prefix-shortcut').textContent = prefix?.shortcut || 'Not set';
}

async function openShortcutSettings() {
  if (api.commands.openShortcutSettings) {
    await api.commands.openShortcutSettings(); // Firefox 137+
  } else if (api.runtime.getURL('').startsWith('chrome-extension:')) {
    await api.tabs.create({ url: 'chrome://extensions/shortcuts' });
  } else {
    $('#prefix-help').textContent =
      'Open about:addons → ⚙ → Manage Extension Shortcuts to change the prefix key.';
  }
}
