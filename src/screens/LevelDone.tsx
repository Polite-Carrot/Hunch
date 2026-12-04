import { useEffect, useRef } from 'preact/hooks';
import type { GameState } from '../game/types.ts';
import type { PackMeta } from '../data/levels.ts';
import { LEVEL_RULES, STAR_CHIPS, starsFor } from '../game/levels.ts';
import { TILE_EMOJI, tileFor } from '../game/engine.ts';
import { Header } from '../components/Header.tsx';
import { ArrowRight, Close, Share } from '../components/Icons.tsx';
import { levelShareText, type Challenge } from '../game/challenge.ts';
import { shareResult } from '../services/share.ts';
import { SITE_URL } from '../config.ts';
import * as sound from '../services/sound.ts';
import { Burst } from '../components/Burst.tsx';
import { useCountUp } from '../components/useCountUp.ts';
import { animate } from '../services/motion.ts';
import { StarRow } from './Levels.tsx';

interface Props {
  meta: PackMeta;
  level: number;
  state: GameState;
  /** Best chips before this attempt (null = first go). */
  prevBest: number | null;
  /** Set when this level was opened from a friend's challenge link. */
  challenge: Challenge | null;
  onToast(msg: string): void;
  onNext(): void;
  onReplay(): void;
  onBack(): void;
}

const fmt = (n: number) => n.toLocaleString('en-GB');

export function LevelDone({ meta, level, state, prevBest, challenge, onToast, onNext, onReplay, onBack }: Props) {
  const bust = state.status === 'bust';
  const stars = starsFor(state.chips);
  const before = starsFor(prevBest);
  const chips = useCountUp(state.chips, 900, LEVEL_RULES.startChips);
  const starsEl = useRef<HTMLSpanElement>(null);
  const hasNext = level + 1 < meta.levels && (stars > 0 || before > 0);
  const toNext = stars === 3 ? null : stars === 2 ? STAR_CHIPS[1] : stars === 1 ? STAR_CHIPS[0] : null;

  const score = bust ? 0 : state.chips;
  const beat = challenge ? score > challenge.score : null;

  const share = async () => {
    const text = levelShareText({ title: meta.title, icon: meta.icon, pack: meta.id, level, state }, SITE_URL);
    const out = await shareResult(text);
    if (out === 'copied') onToast('Challenge link copied');
    else if (out === 'failed') onToast('Couldn’t share — try again');
  };

  useEffect(() => {
    [0, 1, 2].slice(0, stars).forEach((i) => setTimeout(() => sound.star(i), 250 + i * 220 + 300));
    [...(starsEl.current?.children ?? [])].forEach((el, i) =>
      animate(el, [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'scale(1.25) rotate(8deg)', offset: 0.7 }, { transform: 'none' }], {
        duration: 420,
        delay: 250 + i * 220,
        easing: 'ease-out',
        fill: 'backwards',
      }),
    );
  }, []);

  return (
    <div class="screen results level-done" style={{ '--pack': meta.colour }}>
      <Header
        left={
          <span class="bar-title">
            {meta.icon} {meta.title} · {level + 1}
          </span>
        }
        right={
          <button class="icon-btn" aria-label="Back to levels" onClick={onBack}>
            <Close />
          </button>
        }
      />
      <main class="results-main">
        <section class="final">
          <div class="star-burst">
            <span ref={starsEl}>
              <StarRow n={stars} size={46} class="big" />
            </span>
            {stars > before && stars > 0 && <Burst />}
          </div>
          {bust ? (
            <>
              <p class="eyebrow loss">Out of chips on Q{state.turns.length}</p>
              <div class="final-n loss">Bust</div>
            </>
          ) : (
            <>
              <p class="eyebrow">{stars > before && prevBest != null ? 'New best' : `Level ${level + 1} complete`}</p>
              <div class="final-n">
                {fmt(chips)}
                <span class="unit">chips</span>
              </div>
            </>
          )}
          {challenge && (
            <p class={'challenge-result ' + (beat ? 'won' : 'lost')}>
              {beat
                ? `You beat the challenge of ${fmt(challenge.score)}!`
                : score === challenge.score
                  ? `Dead heat at ${fmt(score)}.`
                  : bust
                    ? `Challenge: ${fmt(challenge.score)}. Try again to beat it.`
                    : `Challenge: ${fmt(challenge.score)}. You were ${fmt(challenge.score - score)} short.`}
            </p>
          )}
          <div class="tiles-row" style={{ '--n': state.turns.length }} aria-label="Result per question">
            {state.turns.map((t, i) => (
              <span key={i} class={'rtile ' + tileFor(t, LEVEL_RULES)}>
                {TILE_EMOJI[tileFor(t, LEVEL_RULES)]}
              </span>
            ))}
          </div>
          <p class="muted">
            {bust
              ? 'Finish the level without going bust to earn a star.'
              : toNext
                ? `Reach ${fmt(toNext)} chips for ${'★'.repeat(stars + 1)}.`
                : 'Perfect pack play. Three stars.'}
            {prevBest != null && prevBest > state.chips && ` Your best here: ${fmt(prevBest)}.`}
          </p>
          {hasNext && (
            <button class="btn btn-primary btn-xl" onClick={onNext}>
              Level {level + 2} <ArrowRight />
            </button>
          )}
          <div class="done-actions">
            <button class={'btn ' + (hasNext ? 'btn-soft' : 'btn-primary')} onClick={onReplay}>
              {bust || stars < 3 ? 'Try again' : 'Play again'}
            </button>
            <button class="btn btn-soft" onClick={share}>
              <Share size={18} /> Challenge
            </button>
          </div>
          <button class="link" onClick={onBack}>
            All {meta.title} levels
          </button>
        </section>
      </main>
    </div>
  );
}
