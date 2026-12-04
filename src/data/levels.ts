import type { Question } from '../game/types.ts';
import { kv } from './storage.ts';
import { PUZZLE_BASE } from './puzzles.ts';

/** Level packs live next to the daily puzzles (puzzles/levels/), so they update without an app release. */
export interface PackMeta {
  id: string;
  title: string;
  icon: string;
  colour: string;
  blurb: string;
  levels: number;
}
export interface Pack extends Omit<PackMeta, 'levels'> {
  levels: { questions: Question[] }[];
}

const cache = new Map<string, Promise<unknown>>();
function getJson<T>(path: string): Promise<T | null> {
  let p = cache.get(path) as Promise<T | null> | undefined;
  if (!p) {
    p = fetch(PUZZLE_BASE + path)
      .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
      .catch(() => null);
    p.then((v) => v == null && cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

export const loadPacks = () => getJson<{ packs: PackMeta[] }>('levels/index.json').then((v) => v?.packs ?? null);
export const loadPack = (id: string) => getJson<Pack>(`levels/${id}.json`);

/** Best chips per level, per pack. */
export type LevelProgress = Record<string, (number | null)[]>;
const KEY = 'levels.v1';
export const loadLevelProgress = async () => (await kv.get<LevelProgress>(KEY)) ?? {};

/** Records a finished level; keeps the best. Returns the updated progress. */
export async function recordLevel(pack: string, level: number, chips: number): Promise<LevelProgress> {
  const all = await loadLevelProgress();
  const row = all[pack] ?? [];
  while (row.length <= level) row.push(null);
  row[level] = Math.max(row[level] ?? -1, chips);
  all[pack] = row;
  await kv.set(KEY, all);
  return all;
}

/** A level in progress, so leaving mid-level (or closing the app) picks up where you were. */
export interface LevelRun {
  pack: string;
  level: number;
  /** First question of the level, so a run is dropped if the level is re-dealt. */
  check: string;
  state: import('../game/types.ts').GameState;
}
const RUN = 'levels.run';
export const loadLevelRun = () => kv.get<LevelRun>(RUN);
export const saveLevelRun = (run: LevelRun) => kv.set(RUN, run);
export const clearLevelRun = () => kv.remove(RUN);
