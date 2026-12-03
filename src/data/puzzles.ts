import type { Puzzle } from '../game/types.ts';
import type { DateKey } from './date.ts';

/**
 * Where puzzles come from. A backend implementation only needs to satisfy PuzzleSource.
 */
export interface PuzzleSource {
  get(date: DateKey): Promise<Puzzle | null>;
  /** Warm the cache (service worker + memory) for a future day. */
  prefetch(date: DateKey): void;
}

interface Pack {
  month: string;
  puzzles: Puzzle[];
}

const getJson = <T>(url: string): Promise<T | null> =>
  fetch(url)
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);

/**
 * v1: static JSON. Puzzles are fetched a month at a time (/puzzles/YYYY-MM.json,
 * built from the day files), so one request covers the whole month and the
 * service worker keeps it offline. Falls back to the single day file.
 */
export function staticSource(base: string): PuzzleSource {
  const packs = new Map<string, Promise<Pack | null>>();
  const pack = (month: string) => {
    let p = packs.get(month);
    if (!p) {
      p = getJson<Pack>(`${base}${month}.json`);
      p.then((v) => v == null && packs.delete(month)); // allow retry after a miss
      packs.set(month, p);
    }
    return p;
  };
  return {
    async get(date) {
      const found = (await pack(date.slice(0, 7)))?.puzzles.find((p) => p.date === date);
      return found ?? getJson<Puzzle>(`${base}${date}.json`);
    },
    prefetch(date) {
      void pack(date.slice(0, 7));
    },
  };
}

/**
 * Web: same-origin /puzzles/. Native apps should set VITE_PUZZLE_BASE to the hosted
 * puzzles URL (e.g. https://example.com/puzzles/) so new days arrive without an app update.
 */
export const PUZZLE_BASE = import.meta.env.VITE_PUZZLE_BASE || `${import.meta.env.BASE_URL}puzzles/`;
export const puzzles: PuzzleSource = staticSource(PUZZLE_BASE);
