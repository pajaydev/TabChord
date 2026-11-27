// Pure tab-selection helpers. `tabs` are tabs of one window in index order.

export function pickCycleTarget(tabs, offset) {
  if (tabs.length === 0) return undefined;
  const current = Math.max(0, tabs.findIndex((t) => t.active));
  return tabs[(current + offset + tabs.length) % tabs.length];
}

/** 1–8 select that position; 9 always selects the last tab (like Chrome's Ctrl+9). */
export function pickJumpTarget(tabs, n) {
  return n === 9 ? tabs.at(-1) : tabs[n - 1];
}

/** Most recently accessed tab other than the current one, across all windows. */
export function pickLastUsed(tabs, currentTabId) {
  return tabs
    .filter((t) => t.id !== currentTabId && t.lastAccessed)
    .sort((a, b) => b.lastAccessed - a.lastAccessed)[0];
}
