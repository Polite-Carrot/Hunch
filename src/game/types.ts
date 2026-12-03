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
export interface Turn {
  pick: number;
  stake: number;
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
