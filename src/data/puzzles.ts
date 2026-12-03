import type { Puzzle } from '../game/types.ts';
import type { DateKey } from './date.ts';

/**
 * Where puzzles come from. v1: static JSON per day under /puzzles/.
 * A backend implementation only needs to satisfy PuzzleSource.
 */
export interface PuzzleSource {
  get(date: DateKey): Promise<Puzzle | null>;
  /** Warm the cache (service worker + memory) for a future day. */
  prefetch(date: DateKey): void;
}

export function staticSource(base: string): PuzzleSource {
  const mem = new Map<DateKey, Promise<Puzzle | null>>();
  const load = (date: DateKey) => {
    let p = mem.get(date);
    if (!p) {
      p = fetch(`${base}${date}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<Puzzle>) : null))
        .catch(() => null);
      p.then((v) => v == null && mem.delete(date)); // allow retry after a miss
      mem.set(date, p);
    }
    return p;
  };
  return {
    get: load,
    prefetch(date) {
      void load(date);
    },
  };
}

/**
 * Web: same-origin /puzzles/. Native apps should set VITE_PUZZLE_BASE to the hosted
 * puzzles URL (e.g. https://hunch.game/puzzles/) so new days arrive without an app update.
 */
export const puzzles: PuzzleSource = staticSource(import.meta.env.VITE_PUZZLE_BASE || `${import.meta.env.BASE_URL}puzzles/`);
