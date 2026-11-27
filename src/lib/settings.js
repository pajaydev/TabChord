import { api } from './browser.js';
import { DEFAULT_KEYMAP, mergeKeymap, validateKeymap } from './keymap.js';

const DEFAULTS = { keymap: DEFAULT_KEYMAP, startInSearch: false };

export async function loadSettings() {
  const stored = await api.storage.sync.get(DEFAULTS);
  return {
    keymap: mergeKeymap(stored.keymap),
    startInSearch: Boolean(stored.startInSearch),
  };
}

export async function saveSettings({ keymap, startInSearch }) {
  const errors = validateKeymap(keymap);
  if (errors.length) throw new Error(errors.map((e) => e.message).join(' '));
  await api.storage.sync.set({ keymap: { ...keymap }, startInSearch: Boolean(startInSearch) });
}
