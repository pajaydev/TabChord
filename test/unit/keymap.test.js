import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_KEYMAP,
  isAssignableKey,
  keyFromEvent,
  mergeKeymap,
  resolveKey,
  validateKeymap,
} from '../../src/lib/keymap.js';

describe('isAssignableKey', () => {
  it('accepts single printable non-digit characters', () => {
    for (const key of ['w', 'W', ',', '/', 'é']) assert.ok(isAssignableKey(key), key);
  });

  it('rejects digits, whitespace, multi-char and non-strings', () => {
    for (const key of ['1', '0', ' ', '', 'ab', 'Enter', undefined, 5]) {
      assert.equal(isAssignableKey(key), false, String(key));
    }
  });
});

describe('validateKeymap', () => {
  it('accepts the defaults', () => {
    assert.deepEqual(validateKeymap(DEFAULT_KEYMAP), []);
  });

  it('reports duplicate keys against the later action', () => {
    const errors = validateKeymap({ ...DEFAULT_KEYMAP, next: 'w' });
    assert.equal(errors.length, 1);
    assert.equal(errors[0].action, 'next');
    assert.match(errors[0].message, /Search tabs/);
  });

  it('reports missing or invalid keys', () => {
    const errors = validateKeymap({ ...DEFAULT_KEYMAP, close: '3', last: undefined });
    assert.deepEqual(errors.map((e) => e.action).sort(), ['close', 'last']);
  });
});

describe('mergeKeymap', () => {
  it('fills in defaults and applies valid overrides', () => {
    assert.deepEqual(mergeKeymap({ search: 's' }), { ...DEFAULT_KEYMAP, search: 's' });
  });

  it('ignores unknown actions and invalid values', () => {
    assert.deepEqual(mergeKeymap({ bogus: 'z', next: '7' }), DEFAULT_KEYMAP);
  });

  it('falls back to defaults when overrides collide', () => {
    assert.deepEqual(mergeKeymap({ search: 'n' }), DEFAULT_KEYMAP);
  });

  it('handles missing storage', () => {
    assert.deepEqual(mergeKeymap(undefined), DEFAULT_KEYMAP);
  });
});

describe('keyFromEvent', () => {
  it('returns printable keys and preserves case', () => {
    assert.equal(keyFromEvent({ key: 'w' }), 'w');
    assert.equal(keyFromEvent({ key: 'W', shiftKey: true }), 'W');
  });

  it('accepts keys with Ctrl still held only when allowed', () => {
    assert.equal(keyFromEvent({ key: 'w', ctrlKey: true }, { allowCtrl: true }), 'w');
    assert.equal(keyFromEvent({ key: 'w', ctrlKey: true, metaKey: true }, { allowCtrl: true }), null);
  });

  it('ignores modifier chords and named keys', () => {
    assert.equal(keyFromEvent({ key: 'a', ctrlKey: true }), null);
    assert.equal(keyFromEvent({ key: 'a', metaKey: true }), null);
    assert.equal(keyFromEvent({ key: 'Shift' }), null);
    assert.equal(keyFromEvent({ key: 'Enter' }), null);
  });
});

describe('resolveKey', () => {
  it('maps digits to jumps', () => {
    assert.deepEqual(resolveKey(DEFAULT_KEYMAP, '4'), { type: 'jump', index: 4 });
  });

  it('maps bound keys to actions', () => {
    assert.deepEqual(resolveKey(DEFAULT_KEYMAP, 'w'), { type: 'action', id: 'search' });
  });

  it('falls back to the lowercase binding for Shift / Caps Lock', () => {
    assert.deepEqual(resolveKey(DEFAULT_KEYMAP, 'W'), { type: 'action', id: 'search' });
    assert.deepEqual(resolveKey({ ...DEFAULT_KEYMAP, close: 'W' }, 'W'), { type: 'action', id: 'close' });
  });

  it('returns null for unbound keys', () => {
    assert.equal(resolveKey(DEFAULT_KEYMAP, 'z'), null);
    assert.equal(resolveKey(DEFAULT_KEYMAP, '0'), null);
  });
});
