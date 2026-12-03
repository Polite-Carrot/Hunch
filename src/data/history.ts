import type { GameState } from '../game/types.ts';
import { addDays, type DateKey } from './date.ts';
import type { KV } from './storage.ts';

/** A finished game. Kept small; this is also the payload a future backend / friend league would receive. */
export interface ResultRecord {
  date: DateKey;
  number: number;
  mode: string;
  chips: number;
  bust: boolean;
  turns: GameState['turns'];
}

export interface Stats {
  played: number;
  wins: number; // finished above the starting stack
  winPct: number;
  best: number;
  currentStreak: number;
  maxStreak: number;
  /** Histogram of final chip counts, see BUCKETS. */
  distribution: number[];
}

export const BUCKETS: { label: string; test: (r: ResultRecord) => boolean }[] = [
  { label: 'Bust', test: (r) => r.bust },
  { label: '1–99', test: (r) => !r.bust && r.chips < 100 },
  { label: '100–249', test: (r) => r.chips >= 100 && r.chips < 250 },
  { label: '250–499', test: (r) => r.chips >= 250 && r.chips < 500 },
  { label: '500–999', test: (r) => r.chips >= 500 && r.chips < 1000 },
  { label: '1k–2.5k', test: (r) => r.chips >= 1000 && r.chips < 2500 },
  { label: '2.5k+', test: (r) => r.chips >= 2500 },
];

const HISTORY = 'history.v1';
const progressKey = (mode: string) => `progress.${mode}.v1`;

export function createHistory(kv: KV) {
  return {
    async all(): Promise<ResultRecord[]> {
      return (await kv.get<ResultRecord[]>(HISTORY)) ?? [];
    },
    async forDate(date: DateKey, mode = 'classic'): Promise<ResultRecord | null> {
      return (await this.all()).find((r) => r.date === date && r.mode === mode) ?? null;
    },
    async record(state: GameState): Promise<ResultRecord> {
      const rec: ResultRecord = {
        date: state.date,
        number: state.number,
        mode: state.mode,
        chips: state.chips,
        bust: state.status === 'bust',
        turns: state.turns,
      };
      const all = (await this.all()).filter((r) => !(r.date === rec.date && r.mode === rec.mode));
      all.push(rec);
      all.sort((a, b) => (a.date < b.date ? -1 : 1));
      await kv.set(HISTORY, all);
      await kv.remove(progressKey(state.mode));
      return rec;
    },
    /** In-progress game, so a refresh mid-game resumes rather than restarts. */
    async progress(date: DateKey, mode = 'classic'): Promise<GameState | null> {
      const p = await kv.get<GameState>(progressKey(mode));
      return p && p.date === date && p.status === 'playing' ? p : null;
    },
    async saveProgress(state: GameState): Promise<void> {
      await kv.set(progressKey(state.mode), state);
    },
  };
}

export function computeStats(records: ResultRecord[], today: DateKey, startChips = 100): Stats {
  const classic = records.filter((r) => r.mode === 'classic');
  const days = new Set(classic.map((r) => r.date));
  const sorted = [...days].sort();

  let maxStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    maxStreak = Math.max(maxStreak, run);
    prev = d;
  }
  // Current streak counts back from today (or yesterday, if today isn't played yet).
  let cursor = days.has(today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (days.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  const wins = classic.filter((r) => !r.bust && r.chips > startChips).length;
  return {
    played: classic.length,
    wins,
    winPct: classic.length ? Math.round((wins / classic.length) * 100) : 0,
    best: classic.reduce((m, r) => Math.max(m, r.chips), 0),
    currentStreak,
    maxStreak,
    distribution: BUCKETS.map((b) => classic.filter(b.test).length),
  };
}
