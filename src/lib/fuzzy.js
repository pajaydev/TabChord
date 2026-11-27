// Fuzzy matching and tab ranking. Pure module: no browser APIs.

const SEPARATORS = new Set([' ', '-', '_', '.', '/', ':', '?', '&', '=', '#', '|', '(', '[']);
const URL_PENALTY = 4;
// Average per-character score below which a match is treated as noise
// (e.g. letters scattered across a long URL).
const MIN_AVG_SCORE = 4;

const isBoundary = (text, i) =>
  i === 0 ||
  SEPARATORS.has(text[i - 1]) ||
  (text[i] !== text[i].toLowerCase() && text[i - 1] === text[i - 1].toLowerCase());

function score(indices, text) {
  let total = -indices[0] * 0.1; // earlier matches rank higher
  indices.forEach((idx, i) => {
    total += 1;
    if (isBoundary(text, idx)) total += 8;
    if (i > 0) {
      const gap = idx - indices[i - 1] - 1;
      total += gap === 0 ? 5 : -Math.min(gap, 3);
    }
  });
  return total;
}

/**
 * Subsequence match of `query` in `text` (case-insensitive, whitespace ignored).
 * Returns `{ score, indices }` for the best-scoring start position, or null.
 */
export function fuzzyMatch(query, text) {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (!q) return { score: 0, indices: [] };
  const lower = text.toLowerCase();

  let best = null;
  for (let start = lower.indexOf(q[0]); start !== -1; start = lower.indexOf(q[0], start + 1)) {
    const indices = [start];
    for (let qi = 1, from = start + 1; qi < q.length; qi++) {
      const found = lower.indexOf(q[qi], from);
      if (found === -1) return best; // later starts can't match either
      indices.push(found);
      from = found + 1;
    }
    const s = score(indices, text);
    if (!best || s > best.score) best = { score: s, indices };
  }
  return best;
}

/** Most recently used first; the currently active tab goes last (Alt-Tab style). */
export function compareRecency(activeTabId) {
  return (a, b) =>
    (a.id === activeTabId) - (b.id === activeTabId) ||
    (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0) ||
    a.windowId - b.windowId ||
    a.index - b.index;
}

/** Query strings and fragments are long and random; don't match against them. */
const matchableUrl = (url = '') => url.replace(/[?#].*$/, '');

/**
 * Returns `[{ tab, titleIndices, urlIndices }]` ordered best match first.
 * Whitespace-separated words must all match, in any order, each against the
 * title or the URL.
 */
export function rankTabs(query, tabs, activeTabId) {
  const byRecency = compareRecency(activeTabId);
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [...tabs].sort(byRecency).map((tab) => ({ tab, titleIndices: [], urlIndices: [] }));
  }
  const minScore = MIN_AVG_SCORE * words.join('').length;

  const results = [];
  for (const tab of tabs) {
    const match = matchWords(words, tab.title ?? '', matchableUrl(tab.url));
    if (match && match.score >= minScore) results.push({ tab, ...match });
  }
  return results.sort((a, b) => b.score - a.score || byRecency(a.tab, b.tab));
}

function matchWords(words, title, url) {
  const result = { score: 0, titleIndices: [], urlIndices: [] };
  for (const word of words) {
    const inTitle = fuzzyMatch(word, title);
    const inUrl = fuzzyMatch(word, url);
    if (!inTitle && !inUrl) return null;
    const titleScore = inTitle ? inTitle.score : -Infinity;
    const urlScore = inUrl ? inUrl.score - URL_PENALTY : -Infinity;
    if (titleScore >= urlScore) {
      result.score += titleScore;
      result.titleIndices.push(...inTitle.indices);
    } else {
      result.score += urlScore;
      result.urlIndices.push(...inUrl.indices);
    }
  }
  return result;
}
