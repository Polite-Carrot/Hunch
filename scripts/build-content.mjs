// Deals level packs and daily puzzles out of the Endless Puzzle question bank.
//
//   npm run content                    top up level packs + daily puzzles to the end of next month
//   npm run content -- --until 2027-03-31
//
// Stable: existing levels and daily files are never changed, only added to, so
// nobody's stars end up on a level that changed under them. No fact is used twice
// across all levels and days (hand-written daily questions included).
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../content/endless-bank/questions.js');
require('../content/endless-bank/bank.js');
const { statics, rng, hash } = globalThis.Bank;

const LAUNCH = readFileSync('src/config.ts', 'utf8').match(/LAUNCH_DATE = '(\d{4}-\d{2}-\d{2})'/)[1];
const PUZZLES = 'public/puzzles';
const LEVELS = `${PUZZLES}/levels`;

/** Level packs, in display order. Raise `levels` to grow a pack; existing levels are kept. */
export const PACKS = [
  { id: 'geography', title: 'Geography', icon: '🌍', colour: '#3b7bf7', blurb: 'Capitals, rivers, flags and far-off places', levels: 10 },
  { id: 'science', title: 'Science', icon: '🧪', colour: '#2fc15e', blurb: 'Elements, inventions and how things work', levels: 10 },
  { id: 'space', title: 'Space', icon: '🪐', colour: '#9a53ef', blurb: 'Planets, stars and missions', levels: 10 },
  { id: 'nature', title: 'Nature', icon: '🐾', colour: '#ff8700', blurb: 'Animals, plants and the living world', levels: 10 },
  { id: 'history', title: 'History', icon: '🏛️', colour: '#d8a35a', blurb: 'Empires, inventions and turning points', levels: 10 },
  { id: 'words', title: 'Words', icon: '📖', colour: '#ff5d8f', blurb: 'Meanings, origins and wordplay', levels: 10 },
  { id: 'general', title: 'General Knowledge', icon: '💡', colour: '#16c7c0', blurb: 'A bit of everything', levels: 10 },
];
const CATEGORY_LABEL = { ...Object.fromEntries(PACKS.map((p) => [p.id, p.title])), general: 'General knowledge' };
const ODDS = { easy: 1, normal: 1, hard: 2, xhard: 3 };
const DIFFS = ['easy', 'normal', 'hard', 'xhard'];
// Questions per difficulty at level 1 and at the last anchor; levels between blend.
const LEVEL_MIX = [
  [1, [3, 3, 1, 1]],
  [10, [0, 2, 3, 3]],
];
const DAILY_SLOTS = ['easy', 'normal', 'normal', 'hard', 'hard', 'hard', 'xhard', 'xhard'];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const write = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');

// ── What's already used ──
const used = new Set(); // facts and normalised question texts
const markUsed = (q) => used.add(norm(q.question ?? q.q));
const dayFiles = readdirSync(PUZZLES).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
for (const f of dayFiles) readJson(`${PUZZLES}/${f}`).questions.forEach(markUsed);
mkdirSync(LEVELS, { recursive: true });
const existingPacks = Object.fromEntries(
  PACKS.filter((p) => existsSync(`${LEVELS}/${p.id}.json`)).map((p) => [p.id, readJson(`${LEVELS}/${p.id}.json`)]),
);
for (const pk of Object.values(existingPacks)) for (const l of pk.levels) l.questions.forEach(markUsed);
const factOf = new Map(statics.map((q) => [norm(q.q), q.fact]));
const usedFacts = new Set([...used].map((t) => factOf.get(t)).filter(Boolean));

// ── Pools: written + table questions (no generated maths), shuffled per category/difficulty ──
const pools = {};
for (const q of statics) {
  if (q.category === 'maths') continue;
  ((pools[q.category] ??= {})[q.difficulty] ??= []).push(q);
}
for (const c of Object.keys(pools))
  for (const d of DIFFS) {
    const r = rng(hash(`hunch:${c}:${d}`));
    pools[c][d].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = pools[c][d].length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pools[c][d][i], pools[c][d][j]] = [pools[c][d][j], pools[c][d][i]];
    }
  }

function take(category, difficulty) {
  const pool = pools[category][difficulty];
  const i = pool.findIndex((q) => !usedFacts.has(q.fact) && !used.has(norm(q.q)));
  if (i < 0) throw new Error(`Bank ran out of ${difficulty} ${category} questions`);
  const [q] = pool.splice(i, 1);
  usedFacts.add(q.fact);
  used.add(norm(q.q));
  return toHunch(q);
}

/** Bank shape → Hunch shape. The bank keeps the right answer first; shuffle it in, seeded by id. */
function toHunch(q) {
  const r = rng(hash(`hunch:order:${q.id}`));
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    question: q.q,
    options: order.map((i) => String(q.answers[i])),
    correctIndex: order.indexOf(0),
    odds: ODDS[q.difficulty],
    category: CATEGORY_LABEL[q.category],
    funFact: q.why,
    ref: q.id,
  };
}

function mixFor(level) {
  const last = LEVEL_MIX.at(-1);
  if (level >= last[0]) return last[1];
  let i = 0;
  while (level > LEVEL_MIX[i + 1][0]) i++;
  const [[l0, a], [l1, b]] = [LEVEL_MIX[i], LEVEL_MIX[i + 1]];
  const t = (level - l0) / (l1 - l0);
  const raw = a.map((x, k) => x + (b[k] - x) * t);
  const out = raw.map(Math.floor);
  const order = raw.map((x, k) => [x - Math.floor(x), k]).sort((p, q) => q[0] - p[0]);
  for (let k = 0; out.reduce((s, x) => s + x, 0) < 8; k++) out[order[k][1]]++;
  return out;
}

// ── Level packs ──
let newLevels = 0;
const index = [];
for (const p of PACKS) {
  const pack = existingPacks[p.id] ?? { id: p.id, levels: [] };
  Object.assign(pack, { id: p.id, title: p.title, icon: p.icon, colour: p.colour, blurb: p.blurb });
  for (let L = pack.levels.length + 1; L <= p.levels; L++) {
    const mix = mixFor(L);
    const questions = DIFFS.flatMap((d, k) => Array.from({ length: mix[k] }, () => take(p.id, d)));
    pack.levels.push({ questions });
    newLevels++;
  }
  write(`${LEVELS}/${p.id}.json`, { id: pack.id, title: pack.title, icon: pack.icon, colour: pack.colour, blurb: pack.blurb, levels: pack.levels });
  index.push({ id: p.id, title: p.title, icon: p.icon, colour: p.colour, blurb: p.blurb, levels: pack.levels.length });
}
write(`${LEVELS}/index.json`, { packs: index });

// ── Daily puzzles: fill every missing day up to --until (default: end of next month) ──
const arg = process.argv.indexOf('--until');
const now = new Date();
const until = arg > 0 ? process.argv[arg + 1] : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
const toKey = (d) => d.toISOString().slice(0, 10);
const cats = PACKS.map((p) => p.id);
let newDays = 0;
for (let d = new Date(LAUNCH + 'T00:00:00Z'); toKey(d) <= until; d.setUTCDate(d.getUTCDate() + 1)) {
  const date = toKey(d);
  const file = `${PUZZLES}/${date}.json`;
  if (existsSync(file)) continue;
  const number = Math.round((d - new Date(LAUNCH + 'T00:00:00Z')) / 864e5) + 1;
  // Eight slots across seven categories: a seeded rotation, never the same category twice in a row.
  const r = rng(hash(`hunch:daily:${date}`));
  const order = [...cats].sort(() => r() - 0.5);
  const slotCats = [...order, order.find((c) => c !== order[6] && c !== order[0])];
  const questions = DAILY_SLOTS.map((diff, i) => take(slotCats[i], diff));
  write(file, { date, number, questions });
  newDays++;
}

console.log(`Levels: ${index.map((p) => `${p.id} ${p.levels}`).join(', ')} (${newLevels} new)`);
console.log(`Daily puzzles: ${newDays} new, through ${until}`);
