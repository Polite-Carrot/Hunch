import type { GameState } from './types.ts';
import { LEVEL_RULES, starsFor } from './levels.ts';
import { emojiRow } from './share.ts';

/** A friend's score on a level, carried in the link as ?c=pack.level.score (level is 1-based in the URL). */
export interface Challenge {
  pack: string;
  level: number; // 0-based
  score: number;
}

export function parseChallenge(search: string): Challenge | null {
  const m = new URLSearchParams(search)
    .get('c')
    ?.match(/^([a-z]{1,20})\.(\d{1,3})\.(\d{1,7})$/);
  if (!m || +m[2] < 1) return null;
  return { pack: m[1], level: +m[2] - 1, score: +m[3] };
}

export function challengeUrl(site: string, c: Challenge): string {
  return `${site}?c=${c.pack}.${c.level + 1}.${c.score}`;
}

/** Spoiler-free level result with a link that drops a friend straight into the same level. */
export function levelShareText(o: { title: string; icon: string; pack: string; level: number; state: GameState }, site: string): string {
  const bust = o.state.status === 'bust';
  const stars = starsFor(bust ? 0 : o.state.chips);
  const head = `Hunch ${o.icon} ${o.title} ${o.level + 1} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${bust ? '💀 Bust' : `${o.state.chips.toLocaleString('en-GB')} chips`}`;
  const score = bust ? 0 : o.state.chips;
  const call = bust ? 'Think you can do better?' : `Can you beat ${score.toLocaleString('en-GB')}?`;
  return `${head}\n${emojiRow(o.state.turns, LEVEL_RULES)}\n${call} 👉 ${challengeUrl(site, { pack: o.pack, level: o.level, score })}`;
}
