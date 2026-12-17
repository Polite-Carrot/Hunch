// Renders public/og.jpg (1200×630), the link-preview image used when someone
// shares the site, plus public/og/YYYY-MM-DD.jpg for each daily puzzle (the
// preview for that day's share link, /d/<number>/). Day images show only the
// number and date, never questions, so they are made ahead of time. Run after
// `npm run content` adds days (existing images are kept; --all redoes them).
// Uses the pre-installed Playwright Chromium:
//   NODE_PATH=$(npm root -g) node scripts/make-og.mjs
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const chip = (face, rim) =>
  `<div class="chip" style="--face:${face};--rim:${rim}"></div>`;
const stack = (n, face, rim) => `<div class="stack">${Array.from({ length: n }, () => chip(face, rim)).join('')}</div>`;

const card = (text, emoji = '🟢🔥🟢🟡🔴🟢🔥🟢') => `<!doctype html><html><head><style>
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
  .eyebrow { font-size: 30px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #c4f542; margin-bottom: 14px; }
  .emoji { position: absolute; left: 80px; bottom: 54px; font-size: 40px; letter-spacing: 6px; }
</style></head><body>
  <div>
    <div class="brand">
      <svg viewBox="0 0 32 32" width="64" height="64"><rect width="32" height="32" rx="9" fill="#c4f542"/>
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="#0b0c14" stroke-width="3.4"/><circle cx="19.2" cy="12.8" r="3" fill="#0b0c14"/></svg>
      hunch
    </div>
    ${text}
  </div>
  <div class="right">
    <div style="position:absolute;left:10px;bottom:0">${stack(9, '#eceef5', '#8e93ab')}</div>
    <div style="position:absolute;left:190px;bottom:0">${stack(5, '#c4f542', '#6f9419')}</div>
  </div>
  <div class="emoji">${emoji}</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const render = async (html, path, quality) => {
  await page.setContent(html);
  await page.evaluate(() =>
    document.querySelectorAll('.stack').forEach((s) => [...s.children].forEach((c, i) => (c.style.bottom = `${i * 20}px`))),
  );
  await page.screenshot({ path, type: 'jpeg', quality });
};
await render(card('<h1>Bet on what<br>you <em>know.</em></h1><p>The daily trivia game · 8 questions</p>'), 'public/og.jpg', 88);

const all = process.argv.includes('--all');
mkdirSync('public/og', { recursive: true });
let made = 0;
for (const f of readdirSync('public/puzzles').filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))) {
  const { date, number } = JSON.parse(readFileSync(`public/puzzles/${f}`, 'utf8'));
  const out = `public/og/${date}.jpg`;
  if (existsSync(out) && !all) continue;
  const day = new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  await render(card(`<div class="eyebrow">${day}</div><h1>Hunch <em>#${number}</em></h1><p>Can you beat my score?<br>8 questions · 100 chips</p>`, ''), out, 78);
  made++;
}
await browser.close();
console.log(`public/og.jpg written, ${made} day image(s) in public/og/`);
