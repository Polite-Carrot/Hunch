import type { GameState, Hedge, Puzzle, Tile, Turn } from './types.ts';
import type { Rules } from './rules.ts';

/** Pure game logic. No DOM, no storage — easy to test and to run server-side later. */

export function newGame(puzzle: Puzzle, rules: Rules): GameState {
  return { mode: rules.id, date: puzzle.date, number: puzzle.number, chips: rules.startChips, turns: [], status: 'playing' };
}

/** Minimum stake; if you hold fewer chips than the minimum you must stake them all. */
export function minStake(chips: number, rules: Rules): number {
  return Math.min(rules.minStake, chips);
}

export function clampStake(stake: number, chips: number, rules: Rules): number {
  return Math.max(minStake(chips, rules), Math.min(chips, Math.round(stake)));
}

export function quickStake(value: number | 'min', chips: number, rules: Rules): number {
  if (value === 'min') return minStake(chips, rules);
  return clampStake(value >= 1 ? chips : Math.floor(chips * value), chips, rules);
}

export function payout(stake: number, odds: number): number {
  return stake * odds;
}

/**
 * Splits a total stake between the main answer and a hedge. `share` is the
 * fraction on the hedge; each side gets at least one chip.
 */
export function splitStake(total: number, share: number): { main: number; hedge: number } {
  if (total < 2) return { main: total, hedge: 0 };
  const hedge = Math.min(total - 1, Math.max(1, Math.round(total * share)));
  return { main: total - hedge, hedge };
}

/**
 * Net result of a bet: the portion on the right answer pays at the odds, any
 * portion on a wrong answer is lost. Hedging is insurance — it always costs
 * something when your main answer is right.
 */
export function settle(pick: number, stake: number, hedge: Hedge | undefined, correctIndex: number, odds: number): number {
  const hedgeStake = hedge?.stake ?? 0;
  const main = stake - hedgeStake;
  if (pick === correctIndex) return payout(main, odds) - hedgeStake;
  if (hedge && hedge.pick === correctIndex) return payout(hedgeStake, odds) - main;
  return -stake;
}

export function lockIn(state: GameState, puzzle: Puzzle, rules: Rules, pick: number, stake: number, hedgeShare?: { pick: number; share: number }): GameState {
  if (state.status !== 'playing') throw new Error('Game is over');
  const q = puzzle.questions[state.turns.length];
  const s = clampStake(stake, state.chips, rules);
  let hedge: Hedge | undefined;
  if (hedgeShare && hedgeShare.pick !== pick) {
    const share = Math.min(rules.hedge.max, Math.max(rules.hedge.min, hedgeShare.share));
    const split = splitStake(s, share);
    if (split.hedge > 0) hedge = { pick: hedgeShare.pick, stake: split.hedge };
  }
  const after = state.chips + settle(pick, s, hedge, q.correctIndex, q.odds);
  const correct = pick === q.correctIndex || hedge?.pick === q.correctIndex;
  const turn: Turn = { pick, stake: s, correct, before: state.chips, after };
  if (hedge) turn.hedge = hedge;
  const turns = [...state.turns, turn];
  const status = after <= 0 ? 'bust' : turns.length >= Math.min(rules.questions, puzzle.questions.length) ? 'done' : 'playing';
  return { ...state, chips: after, turns, status };
}

/** Emoji tile — judged on the net result, so a hedge that loses chips is a loss. */
export function tileFor(turn: Turn, rules: Rules): Tile {
  const big = turn.stake >= turn.before * rules.bigStakeRatio;
  if (turn.after > turn.before) {
    if (turn.stake <= minStake(turn.before, rules) && turn.stake < turn.before) return 'safe';
    return big ? 'bigwin' : 'win';
  }
  if (turn.after === turn.before) return 'safe'; // a hedge that broke even
  return big ? 'bigloss' : 'loss';
}

export const TILE_EMOJI: Record<Tile, string> = {
  win: '🟢',
  bigwin: '🔥',
  safe: '🟡',
  loss: '🔴',
  bigloss: '💀',
};
