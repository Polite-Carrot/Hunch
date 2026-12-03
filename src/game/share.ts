import type { Turn } from './types.ts';
import type { Rules } from './rules.ts';
import { TILE_EMOJI, tileFor } from './engine.ts';

export interface Shareable {
  number: number;
  chips: number;
  bust: boolean;
  turns: Turn[];
}

/** Spoiler-free share text. */
export function shareText(r: Shareable, rules: Rules, url: string): string {
  const head = r.bust
    ? `Hunch #${r.number} 💀 Bust on Q${r.turns.length}`
    : `Hunch #${r.number} 🎯 ${r.chips.toLocaleString('en-GB')} chips`;
  return `${head}\n${emojiRow(r.turns, rules)}\n${url}`;
}

export function emojiRow(turns: Turn[], rules: Rules): string {
  return turns.map((t) => TILE_EMOJI[tileFor(t, rules)]).join('');
}
