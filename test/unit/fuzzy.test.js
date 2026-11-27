import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fuzzyMatch, rankTabs } from '../../src/lib/fuzzy.js';

describe('fuzzyMatch', () => {
  it('matches subsequences case-insensitively', () => {
    assert.deepEqual(fuzzyMatch('gh', 'GitHub').indices, [0, 3]);
  });

  it('returns null when characters are missing or out of order', () => {
    assert.equal(fuzzyMatch('xyz', 'GitHub'), null);
    assert.equal(fuzzyMatch('bg', 'GitHub'), null);
  });

  it('ignores whitespace in the query', () => {
    assert.ok(fuzzyMatch('git hub', 'GitHub'));
  });

  it('treats an empty query as a match', () => {
    assert.deepEqual(fuzzyMatch('', 'anything'), { score: 0, indices: [] });
  });

  it('prefers word-boundary and consecutive matches', () => {
    const boundary = fuzzyMatch('mail', 'Inbox - Mail');
    assert.deepEqual(boundary.indices, [8, 9, 10, 11]);
    assert.ok(fuzzyMatch('doc', 'Google Docs').score > fuzzyMatch('doc', 'drop of coffee').score);
  });
});

describe('rankTabs', () => {
  const tabs = [
    { id: 1, windowId: 1, index: 0, title: 'GitHub', url: 'https://github.com', lastAccessed: 100 },
    { id: 2, windowId: 1, index: 1, title: 'Google Docs', url: 'https://docs.google.com', lastAccessed: 300 },
    { id: 3, windowId: 1, index: 2, title: 'Hacker News', url: 'https://news.ycombinator.com', lastAccessed: 200 },
  ];
  const ids = (results) => results.map((r) => r.tab.id);

  it('orders by recency with the active tab last when the query is empty', () => {
    assert.deepEqual(ids(rankTabs('', tabs, 2)), [3, 1, 2]);
  });

  it('filters and ranks by best match', () => {
    assert.deepEqual(ids(rankTabs('docs', tabs, 1)), [2]);
    assert.equal(rankTabs('gh', tabs, 2)[0].tab.id, 1);
  });

  it('falls back to URL matches and reports URL indices', () => {
    const [result] = rankTabs('ycomb', tabs, 1);
    assert.equal(result.tab.id, 3);
    assert.deepEqual(result.titleIndices, []);
    assert.ok(result.urlIndices.length === 5);
  });

  it('does not mutate the input', () => {
    const copy = structuredClone(tabs);
    rankTabs('', tabs, 1);
    assert.deepEqual(tabs, copy);
  });

  it('matches words in any order, each against title or URL', () => {
    const repo = { id: 9, windowId: 1, index: 3, title: 'Issues', url: 'https://github.com/acme/repo/issues' };
    assert.deepEqual(ids(rankTabs('issues repo', [...tabs, repo], 1)), [9]);
    assert.deepEqual(ids(rankTabs('repo issues', [...tabs, repo], 1)), [9]);
    assert.deepEqual(rankTabs('issues zzz', [repo], 1), []);
  });

  it('drops weak matches scattered across long URLs', () => {
    const noisy = {
      id: 7,
      windowId: 1,
      index: 4,
      title: 'Report',
      url: `https://example.com/${'q'.repeat(30)}x${'q'.repeat(30)}y${'q'.repeat(30)}z`,
    };
    assert.deepEqual(rankTabs('xyz', [noisy], 1), []);
  });

  it('drops loose matches scattered across a title', () => {
    const music = { id: 6, windowId: 1, index: 6, title: 'Deep Focus – Music', url: 'https://music.example.com/focus' };
    assert.deepEqual(rankTabs('docs', [music], 1), []);
  });

  it('ignores query strings and fragments', () => {
    const tracked = { id: 8, windowId: 1, index: 5, title: 'Shop', url: 'https://shop.example.com/cart?utm_campaign=winter#top' };
    assert.deepEqual(rankTabs('winter', [tracked], 1), []);
    assert.deepEqual(ids(rankTabs('cart', [tracked], 1)), [8]);
  });
});

