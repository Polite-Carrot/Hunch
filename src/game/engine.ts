import type { GameState, Puzzle, Tile, Turn } from './types.ts';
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

export function lockIn(state: GameState, puzzle: Puzzle, rules: Rules, pick: number, stake: number): GameState {
  if (state.status !== 'playing') throw new Error('Game is over');
  const q = puzzle.questions[state.turns.length];
  const s = clampStake(stake, state.chips, rules);
  const correct = pick === q.correctIndex;
  const after = correct ? state.chips + payout(s, q.odds) : state.chips - s;
  const turn: Turn = { pick, stake: s, correct, before: state.chips, after };
  const turns = [...state.turns, turn];
  const status = after <= 0 ? 'bust' : turns.length >= Math.min(rules.questions, puzzle.questions.length) ? 'done' : 'playing';
  return { ...state, chips: after, turns, status };
}

export function tileFor(turn: Turn, rules: Rules): Tile {
  const big = turn.stake >= turn.before * rules.bigStakeRatio;
  if (turn.correct) {
    if (turn.stake <= minStake(turn.before, rules) && turn.stake < turn.before) return 'safe';
    return big ? 'bigwin' : 'win';
  }
  return big ? 'bigloss' : 'loss';
}

export const TILE_EMOJI: Record<Tile, string> = {
  win: '🟢',
  bigwin: '🔥',
  safe: '🟡',
  loss: '🔴',
  bigloss: '💀',
};
