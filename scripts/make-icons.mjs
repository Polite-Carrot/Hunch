// Renders the PNG app icons from public/icons/icon.svg using the
// pre-installed Playwright Chromium. Run once after changing the icon:
//   node scripts/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // global install is fine
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/icons/icon.svg', 'utf8');
const square = svg.replace('rx="9"', 'rx="0"'); // maskable/iOS icons are cropped by the OS
const targets = [
  ['icon-192.png', 192, svg, 0],
  ['icon-512.png', 512, svg, 0],
  ['apple-touch-icon.png', 180, square, 0],
  ['icon-maskable-512.png', 512, square, 0.12],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, src, pad] of targets) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await page.setContent(
    `<body style="margin:0;background:${src === svg ? "transparent" : "#c4f542"};display:grid;place-items:center;width:${size}px;height:${size}px">` +
      src.replace('<svg ', `<svg width="${inner}" height="${inner}" `) +
      '</body>',
  );
  await page.screenshot({ path: `public/icons/${name}`, omitBackground: pad === 0 && src === svg });
}
await browser.close();
console.log('icons written');
