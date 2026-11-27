// Loaded before popup.js only in the demo build, when the popup runs inside the
// stage iframe. It points "current window" at the demo window and hides the
// stage tab, so the popup behaves as if opened from the demo window's toolbar.
(() => {
  if (window.top === window) return;
  const stage = window.top.demoStage;
  const query = chrome.tabs.query.bind(chrome.tabs);
  chrome.tabs.query = async (info = {}) => {
    const { currentWindow, lastFocusedWindow, ...rest } = info;
    const scoped = currentWindow || lastFocusedWindow ? { ...rest, windowId: stage.windowId } : rest;
    const tabs = await query(scoped);
    return tabs.filter((t) => t.id !== stage.tabId);
  };
})();
