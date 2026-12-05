export type Odds = 1 | 2 | 3;

export interface Question {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  odds: Odds;
  category: string;
  funFact: string;
}

export interface Puzzle {
  date: string; // YYYY-MM-DD
  number: number;
  /** Optional theme for themed days, e.g. "Space Week". */
  theme?: string;
  questions: Question[];
}

/** One locked-in answer. */
/** A side bet on a second answer, carved out of the turn's total stake. */
export interface Hedge {
  pick: number;
  stake: number;
}

export interface Turn {
  /** Main answer, or -1 if the clock ran out before one was picked. */
  pick: number;
  /** The question's timer ran out with nothing picked: the minimum stake is lost. */
  timedOut?: true;
  /** Total chips staked this turn (main + hedge). */
  stake: number;
  hedge?: Hedge;
  /** True if either the main answer or the hedge was right. */
  correct: boolean;
  before: number;
  after: number;
}

export type GameStatus = 'playing' | 'done' | 'bust';

/** Serializable game state — persisted after every lock-in. */
export interface GameState {
  mode: string;
  date: string;
  number: number;
  chips: number;
  turns: Turn[];
  status: GameStatus;
}

/** 🟢 correct · 🔥 correct big · 🟡 correct min stake · 🔴 wrong · 💀 wrong big */
export type Tile = 'win' | 'bigwin' | 'safe' | 'loss' | 'bigloss';
