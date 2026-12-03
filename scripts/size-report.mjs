// Reports gzip sizes of the build against the performance budget.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET_JS = 60 * 1024;
const BUDGET_TOTAL = 150 * 1024;
const gz = (p) => gzipSync(readFileSync(p), { level: 9 }).length;
const kb = (n) => (n / 1024).toFixed(1) + ' KB';

const html = readFileSync('dist/index.html', 'utf8');
const critical = ['dist/index.html'];
for (const m of html.matchAll(/(?:src|href)="[^"]*?\/(assets\/[^"]+)"/g)) critical.push('dist/' + m[1]);

let js = 0;
let total = 0;
console.log('\nFirst load (gzip):');
for (const f of critical) {
  const s = gz(f);
  total += s;
  if (f.endsWith('.js')) js += s;
  console.log(`  ${f.padEnd(40)} ${kb(s)}`);
}
// The month's puzzle pack is fetched on load too (count the biggest one).
const pz = readdirSync('dist/puzzles')
  .filter((f) => /^\d{4}-\d{2}\.json$/.test(f))
  .sort((a, b) => statSync(join('dist/puzzles', b)).size - statSync(join('dist/puzzles', a)).size)[0];
const pzs = gz(join('dist/puzzles', pz));
total += pzs;
console.log(`  ${('dist/puzzles/' + pz).padEnd(40)} ${kb(pzs)}`);

const sw = statSync('dist/sw.js').size;
console.log(`\n  JS:    ${kb(js)} / ${kb(BUDGET_JS)} budget`);
console.log(`  Total: ${kb(total)} / ${kb(BUDGET_TOTAL)} budget`);
console.log(`  (sw.js ${kb(sw)} raw, registered after load — off the critical path)\n`);
if (js > BUDGET_JS || total > BUDGET_TOTAL) {
  console.error('✗ Over performance budget');
  process.exit(1);
}
