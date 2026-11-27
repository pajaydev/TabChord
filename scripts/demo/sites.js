// Fake sites served via Playwright routing (no network). Order = tab order.
export const SITES = [
  { url: 'https://github.com/pulls', title: 'Pull requests · GitHub', icon: '🐙', color: '#24292f' },
  { url: 'https://mail.example.com/inbox', title: 'Inbox (3) – Mail', icon: '✉️', color: '#c5221f' },
  { url: 'https://docs.example.com/d/q4-roadmap', title: 'Q4 Roadmap – Docs', icon: '📄', color: '#1a73e8' },
  { url: 'https://news.ycombinator.com/', title: 'Hacker News', icon: '🟧', color: '#ff6600' },
  { url: 'https://developer.mozilla.org/en-US/docs/Web/API/Tabs', title: 'tabs - MDN Web Docs', icon: '📘', color: '#1b1b1b' },
  { url: 'https://calendar.example.com/week', title: 'Calendar – Week of Nov 24', icon: '📅', color: '#188038' },
  { url: 'https://stackoverflow.com/questions/keyboard-shortcuts', title: 'Keyboard shortcuts in extensions - Stack Overflow', icon: '📚', color: '#f48024' },
  { url: 'https://music.example.com/playlist/focus', title: 'Deep Focus – Music', icon: '🎧', color: '#7e3ff2' },
];

export const siteFor = (url) => SITES.find((s) => s.url === url);

export function pageHtml(site) {
  const icon = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${site.icon}</text></svg>`,
  )}`;
  return `<!doctype html><title>${site.title}</title><link rel="icon" href="${icon}"><body>${site.title}</body>`;
}
