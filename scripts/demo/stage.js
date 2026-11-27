// Demo stage: renders a mock browser frame mirroring the real tabs of the demo
// window, and hosts the real TabChord popup in an iframe. Driven by record.js
// through `window.demoStage`.
import { siteFor } from './sites.js';

const $ = (selector) => document.querySelector(selector);
const self = await chrome.tabs.getCurrent();

const stage = {
  tabId: self.id,
  windowId: null,

  async attach(windowId) {
    stage.windowId = windowId;
    await render();
  },

  async openPopup() {
    const frame = document.createElement('iframe');
    frame.src = chrome.runtime.getURL('popup/popup.html');
    $('#popup-anchor').replaceChildren(frame);
    await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    // Size the iframe to its content, like a real popup.
    const fit = () => (frame.style.height = `${frame.contentDocument.body.scrollHeight + 2}px`);
    new ResizeObserver(fit).observe(frame.contentDocument.body);
    fit();
    frame.contentWindow.focus();
  },

  closePopup() {
    $('#popup-anchor').replaceChildren();
  },

  /** Shows the settings page the way Chrome embeds options_ui: a small dialog. */
  async openOptions() {
    const dialog = document.createElement('div');
    dialog.className = 'options-dialog';
    const title = document.createElement('div');
    title.className = 'options-title';
    title.textContent = 'TabChord – tmux-style Tab Switcher';
    const frame = document.createElement('iframe');
    frame.src = chrome.runtime.getURL('options/options.html');
    dialog.append(title, frame);
    $('#dialog-layer').replaceChildren(dialog);
    $('#dialog-layer').hidden = false;
    await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    await new Promise((resolve) => setTimeout(resolve, 150)); // settings load
    frame.style.height = `${frame.contentDocument.documentElement.scrollHeight}px`;
  },

  keycast(...keys) {
    const el = $('#keycast');
    el.replaceChildren(
      ...keys.map((k) => {
        const kbd = document.createElement('kbd');
        kbd.textContent = k;
        return kbd;
      }),
    );
    el.classList.add('show');
    clearTimeout(stage.keycastTimer);
    stage.keycastTimer = setTimeout(() => el.classList.remove('show'), 900);
  },

  caption(text) {
    $('#caption').textContent = text;
  },
};
window.demoStage = stage;

async function render() {
  if (stage.windowId == null) return;
  const tabs = await chrome.tabs.query({ windowId: stage.windowId });
  $('#tabs').replaceChildren(
    ...tabs.map((tab) => {
      const el = document.createElement('div');
      el.className = `tab${tab.active ? ' active' : ''}`;
      const img = document.createElement('img');
      if (tab.favIconUrl) img.src = tab.favIconUrl;
      const title = document.createElement('span');
      title.textContent = tab.title;
      el.append(img, title);
      return el;
    }),
  );

  const active = tabs.find((t) => t.active);
  const site = active && siteFor(active.url);
  $('#address').textContent = active?.url.replace(/^https:\/\//, '') ?? '';
  const content = $('#content');
  content.style.background = site?.color ?? '#444';
  const icon = Object.assign(document.createElement('div'), { className: 'icon', textContent: site?.icon ?? '' });
  const h1 = Object.assign(document.createElement('h1'), { textContent: active?.title ?? '' });
  const p = Object.assign(document.createElement('p'), { textContent: active ? new URL(active.url).host : '' });
  content.replaceChildren(icon, h1, p);
}

// Keep the mock frame in sync; close the popup when a tab is switched (as the real one does).
chrome.tabs.onActivated.addListener(({ windowId }) => {
  if (windowId === stage.windowId) stage.closePopup();
  render();
});
chrome.tabs.onUpdated.addListener(render);
chrome.tabs.onCreated.addListener(render);
chrome.tabs.onRemoved.addListener(render);
