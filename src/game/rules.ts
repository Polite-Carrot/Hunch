/**
 * Rule sets. The daily game is the "classic" mode; extra modes (speed round,
 * hard mode, themed days with different stacks…) add a new entry here and the
 * engine picks it up without changes.
 */
export interface Rules {
  id: string;
  startChips: number;
  minStake: number;
  /** Stake ≥ this fraction of the stack counts as a "big" bet (🔥 / 💀). */
  bigStakeRatio: number;
  questions: number;
  /** Seconds to pick and stake on each question; 0 = untimed. */
  seconds: number;
  /** Hedge split limits: share of the stake on the second answer. */
  hedge: { min: number; max: number; step: number };
  /** Quick-stake buttons: a number = flat chips, a fraction (<1) = share of stack, 1 = all in. */
  quickStakes: { label: string; value: number | 'min' }[];
}

export const CLASSIC: Rules = {
  id: 'classic',
  startChips: 100,
  minStake: 10,
  bigStakeRatio: 0.5,
  questions: 8,
  seconds: 15,
  hedge: { min: 0.1, max: 0.5, step: 0.1 },
  quickStakes: [
    { label: '10', value: 'min' },
    { label: '25%', value: 0.25 },
    { label: '50%', value: 0.5 },
    { label: 'All in', value: 1 },
  ],
};

export const MODES: Record<string, Rules> = { classic: CLASSIC };
