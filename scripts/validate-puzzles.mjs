// Validates every puzzle file against the schema and the content rules.
import { readdirSync, readFileSync } from 'node:fs';

const LAUNCH = readFileSync('src/config.ts', 'utf8').match(/LAUNCH_DATE = '(\d{4}-\d{2}-\d{2})'/)[1];
const day = (k) => Date.UTC(...k.split('-').map((n, i) => +n - (i === 1 ? 1 : 0)));
const QUESTIONS = +readFileSync('src/game/rules.ts', 'utf8').match(/questions: (\d+)/)[1];
// Days published before the move to 8 questions keep their original 5.
const LEGACY_FIVE_UNTIL = '2026-12-03';
const errors = [];
const warnings = [];
const files = readdirSync('public/puzzles').filter((f) => f.endsWith('.json')).sort();

for (const file of files) {
  const err = (m) => errors.push(`${file}: ${m}`);
  let p;
  try {
    p = JSON.parse(readFileSync(`public/puzzles/${file}`, 'utf8'));
  } catch (e) {
    err(`invalid JSON (${e.message})`);
    continue;
  }
  if (`${p.date}.json` !== file) err(`date ${p.date} doesn't match filename`);
  const expected = Math.round((day(p.date) - day(LAUNCH)) / 864e5) + 1;
  if (p.number !== expected) err(`number ${p.number}, expected ${expected}`);
  const want = p.date <= LEGACY_FIVE_UNTIL ? 5 : QUESTIONS;
  if (!Array.isArray(p.questions) || p.questions.length !== want) err(`needs exactly ${want} questions`);
  let prevOdds = 0;
  (p.questions ?? []).forEach((q, i) => {
    const at = `Q${i + 1}`;
    for (const k of ['question', 'category', 'funFact']) if (typeof q[k] !== 'string' || !q[k].trim()) err(`${at} missing ${k}`);
    if (!Array.isArray(q.options) || q.options.length !== 4) err(`${at} needs 4 options`);
    else if (new Set(q.options).size !== 4) err(`${at} has duplicate options`);
    if (![0, 1, 2, 3].includes(q.correctIndex)) err(`${at} bad correctIndex`);
    if (![1, 2, 3].includes(q.odds)) err(`${at} odds must be 1, 2 or 3`);
    if (q.odds < prevOdds) err(`${at} odds go down (questions should run easy → hard)`);
    prevOdds = q.odds;
  });
}

// Monthly refresh helpers: gaps between days, and how long the content lasts.
const dates = files.map((f) => f.slice(0, 10));
for (let i = 1; i < dates.length; i++) {
  const gap = Math.round((day(dates[i]) - day(dates[i - 1])) / 864e5);
  if (gap > 1) warnings.push(`gap: no puzzle for ${gap - 1} day(s) after ${dates[i - 1]}`);
}
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const last = dates.at(-1);
const runway = last ? Math.round((day(last) - day(today)) / 864e5) : -1;
if (runway < 7) warnings.push(`content runs out ${runway < 0 ? 'already' : `in ${runway} day(s)`} (last puzzle ${last}) — time for the monthly refresh`);

for (const w of warnings) console.warn('⚠ ' + w);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`✓ ${files.length} puzzles valid · last puzzle ${last} (${runway} days from today)`);
