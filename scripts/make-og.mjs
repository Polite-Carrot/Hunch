// Renders public/og.jpg (1200×630), the link-preview image used when someone
// shares the site. Uses the pre-installed Playwright Chromium:
//   NODE_PATH=$(npm root -g) node scripts/make-og.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const chip = (face, rim) =>
  `<div class="chip" style="--face:${face};--rim:${rim}"></div>`;
const stack = (n, face, rim) => `<div class="stack">${Array.from({ length: n }, () => chip(face, rim)).join('')}</div>`;

const html = `<!doctype html><html><head><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #0b0c14; color: #f3f4f8; overflow: hidden;
    font-family: ui-rounded, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    display: grid; grid-template-columns: 1fr 380px; align-items: center; padding: 0 80px; position: relative; }
  body::before { content: ''; position: absolute; inset: 0;
    background: radial-gradient(600px 400px at 85% 60%, rgba(196,245,66,.14), transparent 70%); }
  .brand { display: flex; align-items: center; gap: 18px; font-size: 44px; font-weight: 850; letter-spacing: -0.04em; margin-bottom: 40px; }
  h1 { font-size: 104px; line-height: .93; font-weight: 900; letter-spacing: -0.05em; }
  h1 em { font-style: normal; color: #c4f542; }
  p { margin-top: 32px; font-size: 34px; color: #a3a7bd; font-weight: 650; }
  .right { position: relative; height: 420px; }
  .stack { position: absolute; bottom: 0; width: 150px; height: 300px; }
  .chip { position: absolute; left: 0; width: 150px; height: 54px; border-radius: 50%;
    background: repeating-linear-gradient(90deg, transparent 0 18%, rgba(255,255,255,.6) 18% 26%) bottom/100% 38% no-repeat, var(--rim);
    box-shadow: 0 3px 4px rgba(0,0,0,.4); }
  .chip::before { content: ''; position: absolute; inset: 0 0 34% 0; border-radius: 50%;
    background: radial-gradient(closest-side, transparent 52%, rgba(0,0,0,.16) 54% 64%, transparent 66%), var(--face); }
  .emoji { position: absolute; left: 80px; bottom: 54px; font-size: 40px; letter-spacing: 6px; }
</style></head><body>
  <div>
    <div class="brand">
      <svg viewBox="0 0 32 32" width="64" height="64"><rect width="32" height="32" rx="9" fill="#c4f542"/>
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="#0b0c14" stroke-width="3.4"/><circle cx="19.2" cy="12.8" r="3" fill="#0b0c14"/></svg>
      hunch
    </div>
    <h1>Bet on what<br>you <em>know.</em></h1>
    <p>The daily trivia game · 8 questions</p>
  </div>
  <div class="right">
    <div style="position:absolute;left:10px;bottom:0">${stack(9, '#eceef5', '#8e93ab')}</div>
    <div style="position:absolute;left:190px;bottom:0">${stack(5, '#c4f542', '#6f9419')}</div>
  </div>
  <div class="emoji">🟢🔥🟢🟡🔴🟢🔥🟢</div>
</body></html>`
  // stack chips: position each one
  .replace(/<div class="stack">(.*?)<\/div><\/div>/gs, (m) => m);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() =>
  document.querySelectorAll('.stack').forEach((s) => [...s.children].forEach((c, i) => (c.style.bottom = `${i * 20}px`))),
);
await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });
await browser.close();
console.log('public/og.jpg written');
