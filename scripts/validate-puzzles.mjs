// Validates every puzzle file against the schema and the content rules.
import { readdirSync, readFileSync } from 'node:fs';

const LAUNCH = readFileSync('src/config.ts', 'utf8').match(/LAUNCH_DATE = '(\d{4}-\d{2}-\d{2})'/)[1];
const day = (k) => Date.UTC(...k.split('-').map((n, i) => +n - (i === 1 ? 1 : 0)));
const errors = [];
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
  if (!Array.isArray(p.questions) || p.questions.length !== 5) err('needs exactly 5 questions');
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

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`✓ ${files.length} puzzles valid`);
