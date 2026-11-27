// Thin wrappers over the tabs/windows APIs.
import { api } from './browser.js';
import { pickCycleTarget, pickJumpTarget, pickLastUsed } from './tab-select.js';

export const getAllTabs = () => api.tabs.query({});
const getWindowTabs = () => api.tabs.query({ currentWindow: true });

export async function getCurrentTab() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export async function activateTab(tab) {
  if (!tab) return;
  await api.tabs.update(tab.id, { active: true });
  await api.windows.update(tab.windowId, { focused: true });
}

export const cycleTab = async (offset) => activateTab(pickCycleTarget(await getWindowTabs(), offset));

export const jumpToTab = async (n) => activateTab(pickJumpTarget(await getWindowTabs(), n));

export async function switchToLastUsed() {
  const [tabs, current] = await Promise.all([getAllTabs(), getCurrentTab()]);
  await activateTab(pickLastUsed(tabs, current?.id));
}

export const openNewTab = () => api.tabs.create({});

export const closeTab = (tab) => api.tabs.remove(tab.id);

export async function closeCurrentTab() {
  const current = await getCurrentTab();
  if (current) await api.tabs.remove(current.id);
}
