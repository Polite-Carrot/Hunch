import { CLASSIC, type Rules } from './rules.ts';

/** Level packs play exactly like the daily: 100 chips, 8 questions, same stakes and hedging. */
export const LEVEL_RULES: Rules = { ...CLASSIC, id: 'level' };

/** Chips needed for ★★ and ★★★. Finishing without going bust earns ★. */
export const STAR_CHIPS = [200, 400] as const;

export type Stars = 0 | 1 | 2 | 3;

export function starsFor(chips: number | null | undefined): Stars {
  if (chips == null || chips <= 0) return 0;
  return chips >= STAR_CHIPS[1] ? 3 : chips >= STAR_CHIPS[0] ? 2 : 1;
}

/** Best chips per level, `null` = not played. Level 1 is always open; each ★ opens the next. */
export function isUnlocked(best: (number | null)[], i: number): boolean {
  return i === 0 || starsFor(best[i - 1]) > 0;
}

export function packStars(best: (number | null)[]): number {
  return best.reduce<number>((s, c) => s + starsFor(c), 0);
}
