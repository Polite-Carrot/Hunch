import { useEffect, useRef } from 'preact/hooks';
import type { GameState } from '../game/types.ts';
import type { PackMeta } from '../data/levels.ts';
import { LEVEL_RULES, STAR_CHIPS, starsFor } from '../game/levels.ts';
import { TILE_EMOJI, tileFor } from '../game/engine.ts';
import { Header } from '../components/Header.tsx';
import { ArrowRight, Close } from '../components/Icons.tsx';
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
  onNext(): void;
  onReplay(): void;
  onBack(): void;
}

const fmt = (n: number) => n.toLocaleString('en-GB');

export function LevelDone({ meta, level, state, prevBest, onNext, onReplay, onBack }: Props) {
  const bust = state.status === 'bust';
  const stars = starsFor(state.chips);
  const before = starsFor(prevBest);
  const chips = useCountUp(state.chips, 900, LEVEL_RULES.startChips);
  const starsEl = useRef<HTMLSpanElement>(null);
  const hasNext = level + 1 < meta.levels && (stars > 0 || before > 0);
  const toNext = stars === 3 ? null : stars === 2 ? STAR_CHIPS[1] : stars === 1 ? STAR_CHIPS[0] : null;

  useEffect(() => {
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
          <div class="tiles-row" aria-label="Result per question">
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
          <button class={'btn ' + (hasNext ? 'btn-soft' : 'btn-primary btn-xl')} onClick={onReplay}>
            {bust || stars < 3 ? 'Try again' : 'Play again'}
          </button>
          <button class="link" onClick={onBack}>
            All {meta.title} levels
          </button>
        </section>
      </main>
    </div>
  );
}
