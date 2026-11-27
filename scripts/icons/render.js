// Renders src/icons/icon.svg (and icon-16.svg) to the PNG sizes the browsers need.
// Usage: npm run icons
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/icons');
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
// 16px gets a simplified drawing (icon-16.svg); everything else scales icon.svg.
const svgFor = (size) => (size === 16 ? read('icon-16.svg') : read('icon.svg'));
const SIZES = [16, 32, 48, 128];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of SIZES) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svgFor(size)}`,
  );
  await page.screenshot({ path: path.join(dir, `icon-${size}.png`), omitBackground: true });
}
await browser.close();
console.log(`Wrote ${SIZES.map((s) => `icon-${s}.png`).join(', ')}`);
