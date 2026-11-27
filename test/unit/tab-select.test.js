import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pickCycleTarget, pickJumpTarget, pickLastUsed } from '../../src/lib/tab-select.js';

const tabs = [
  { id: 10, active: false, lastAccessed: 50 },
  { id: 11, active: true, lastAccessed: 90 },
  { id: 12, active: false, lastAccessed: 70 },
];

describe('pickCycleTarget', () => {
  it('moves forward and backward with wrap-around', () => {
    assert.equal(pickCycleTarget(tabs, 1).id, 12);
    assert.equal(pickCycleTarget(tabs, -1).id, 10);
    assert.equal(pickCycleTarget([tabs[0], { ...tabs[2], active: true }], 1).id, 10);
  });

  it('handles empty windows', () => {
    assert.equal(pickCycleTarget([], 1), undefined);
  });
});

describe('pickJumpTarget', () => {
  it('selects by 1-based position and 9 selects the last tab', () => {
    assert.equal(pickJumpTarget(tabs, 1).id, 10);
    assert.equal(pickJumpTarget(tabs, 9).id, 12);
    assert.equal(pickJumpTarget(tabs, 5), undefined);
  });
});

describe('pickLastUsed', () => {
  it('returns the most recent tab other than the current one', () => {
    assert.equal(pickLastUsed(tabs, 11).id, 12);
  });

  it('returns undefined when there is no other tab', () => {
    assert.equal(pickLastUsed([tabs[1]], 11), undefined);
  });
});
