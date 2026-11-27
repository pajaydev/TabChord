// Follow-up keys pressed after the prefix shortcut. Pure module: no browser APIs.

export const ACTIONS = Object.freeze([
  { id: 'search', label: 'Search tabs', defaultKey: 'w' },
  { id: 'last', label: 'Last used tab', defaultKey: 'l' },
  { id: 'next', label: 'Next tab', defaultKey: 'n' },
  { id: 'prev', label: 'Previous tab', defaultKey: 'p' },
  { id: 'new', label: 'New tab', defaultKey: 'c' },
  { id: 'close', label: 'Close current tab', defaultKey: 'x' },
  { id: 'settings', label: 'Shortcut settings', defaultKey: ',' },
]);

export const DEFAULT_KEYMAP = Object.freeze(
  Object.fromEntries(ACTIONS.map(({ id, defaultKey }) => [id, defaultKey])),
);

// Digits are reserved for "jump to tab N".
const RESERVED = /^\d$/;

export function isAssignableKey(key) {
  return (
    typeof key === 'string' &&
    [...key].length === 1 &&
    key.trim() !== '' &&
    !RESERVED.test(key)
  );
}

/** Returns a list of `{ action, message }`; empty when the keymap is valid. */
export function validateKeymap(keymap) {
  const errors = [];
  const usedBy = new Map();
  for (const { id, label } of ACTIONS) {
    const key = keymap?.[id];
    if (!isAssignableKey(key)) {
      errors.push({ action: id, message: `${label}: pick a single non-digit key.` });
    } else if (usedBy.has(key)) {
      errors.push({ action: id, message: `"${key}" is already used by ${usedBy.get(key)}.` });
    } else {
      usedBy.set(key, label);
    }
  }
  return errors;
}

/** Overlays stored keys on the defaults; falls back to defaults if the result is invalid. */
export function mergeKeymap(stored) {
  const merged = { ...DEFAULT_KEYMAP };
  for (const { id } of ACTIONS) {
    if (isAssignableKey(stored?.[id])) merged[id] = stored[id];
  }
  return validateKeymap(merged).length === 0 ? merged : { ...DEFAULT_KEYMAP };
}

/**
 * Extracts a single printable key from a KeyboardEvent. Modifier chords are
 * ignored, except that `allowCtrl` accepts keys pressed while Ctrl is still
 * held (tmux-style `C-a C-w`).
 */
export function keyFromEvent(event, { allowCtrl = false } = {}) {
  if (event.metaKey || event.altKey || (event.ctrlKey && !allowCtrl)) return null;
  return [...event.key].length === 1 ? event.key : null;
}

/**
 * Maps a key to `{ type: 'jump', index }`, `{ type: 'action', id }`, or null.
 * An unbound uppercase key (Shift / Caps Lock) falls back to its lowercase binding.
 */
export function resolveKey(keymap, key) {
  if (/^[1-9]$/.test(key)) return { type: 'jump', index: Number(key) };
  const find = (k) => Object.keys(keymap).find((action) => keymap[action] === k);
  const id = find(key) ?? (key !== key.toLowerCase() ? find(key.toLowerCase()) : undefined);
  return id ? { type: 'action', id } : null;
}
