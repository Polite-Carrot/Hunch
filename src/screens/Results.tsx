import { useEffect, useRef } from 'preact/hooks';
import type { Puzzle } from '../game/types.ts';
import { CLASSIC } from '../game/rules.ts';
import { TILE_EMOJI, tileFor } from '../game/engine.ts';
import { shareText } from '../game/share.ts';
import { BUCKETS, type ResultRecord, type Stats } from '../data/history.ts';
import { SITE_URL } from '../config.ts';
import { Header, ThemeToggle } from '../components/Header.tsx';
import { Check, Close, Flame, Share } from '../components/Icons.tsx';
import { Countdown } from '../components/Countdown.tsx';
import { ReminderCard } from '../components/ReminderCard.tsx';
import { useCountUp } from '../components/useCountUp.ts';
import { animate } from '../services/motion.ts';
import { shareResult } from '../services/share.ts';

const native = !!(globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

interface Props {
  result: ResultRecord;
  puzzle: Puzzle | null;
  stats: Stats;
  /** Best score before today, to say whether this is a new PB. */
  prevBest: number;
  fresh: boolean;
  onHome(): void;
  onToast(msg: string): void;
  onRollover(): void;
  onRemindersOn(): void;
}

const fmt = (n: number) => n.toLocaleString('en-GB');

export function Results({ result, puzzle, stats, prevBest, fresh, onHome, onToast, onRollover, onRemindersOn }: Props) {
  const chips = useCountUp(result.chips, 1100, fresh ? CLASSIC.startChips : result.chips);
  const row = useRef<HTMLDivElement>(null);
  const bucket = BUCKETS.findIndex((b) => b.test(result));
  const maxBucket = Math.max(1, ...stats.distribution);
  const pb = !result.bust && result.chips > prevBest && stats.played > 1;

  useEffect(() => {
    if (!fresh || !row.current) return;
    [...row.current.children].forEach((el, i) =>
      animate(el, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
        duration: 380,
        delay: 120 + i * 90,
        easing: 'cubic-bezier(.34,1.56,.64,1)',
        fill: 'backwards',
      }),
    );
  }, []);

  const share = async () => {
    const text = shareText(result, CLASSIC, `${SITE_URL}d/${result.number}/`);
    const out = await shareResult(text);
    if (out === 'copied') onToast('Copied to clipboard');
    else if (out === 'failed') onToast('Couldn’t share — try again');
  };

  return (
    <div class="screen results">
      <Header
        left={<span class="bar-title">Hunch #{result.number}</span>}
        right={
          <>
            <ThemeToggle />
            <button class="icon-btn" aria-label="Close" onClick={onHome}>
              <Close />
            </button>
          </>
        }
      />
      <main class="results-main">
        <section class="final">
          {result.bust ? (
            <>
              <p class="eyebrow loss">Out of chips on Q{result.turns.length}</p>
              <div class="final-n loss">Bust</div>
            </>
          ) : (
            <>
              <p class="eyebrow">{pb ? 'New personal best' : `${result.chips >= CLASSIC.startChips ? 'Finished on' : 'Survived with'}`}</p>
              <div class="final-n">
                {fmt(chips)}
                <span class="unit">chips</span>
              </div>
              {!pb && stats.best > result.chips && <p class="muted">Personal best: {fmt(stats.best)}</p>}
            </>
          )}
          <div class="tiles-row" style={{ '--n': result.turns.length }} ref={row} aria-label="Result per question">
            {result.turns.map((t, i) => (
              <span key={i} class={'rtile ' + tileFor(t, CLASSIC)}>
                {TILE_EMOJI[tileFor(t, CLASSIC)]}
              </span>
            ))}
          </div>
          <button class="btn btn-primary btn-xl" onClick={share}>
            <Share /> Share result
          </button>
          <p class="muted next">
            Next Hunch in <Countdown onZero={onRollover} />
          </p>
        </section>

        <ReminderCard onEnabled={onRemindersOn} onToast={onToast} />

        <section class="card">
          <h3 class="section-title">Statistics</h3>
          <div class="stats-grid">
            <div>
              <b>{stats.played}</b>
              <span>Played</span>
            </div>
            <div>
              <b>{stats.winPct}%</b>
              <span>Win %</span>
            </div>
            <div>
              <b>
                {stats.currentStreak}
                {stats.currentStreak > 1 && <Flame size={18} class="ico-flame" />}
              </b>
              <span>Streak</span>
            </div>
            <div>
              <b>{fmt(stats.best)}</b>
              <span>Best</span>
            </div>
          </div>
          <h4 class="sub-title">Final chips</h4>
          <div class="histo">
            {BUCKETS.map((b, i) => (
              <div class={'hrow' + (i === bucket ? ' today' : '')} key={b.label}>
                <span class="hlabel">{b.label}</span>
                <span class="htrack">
                  <span class="hbar" style={{ transform: `scaleX(${Math.max(0.04, stats.distribution[i] / maxBucket)})` }} />
                </span>
                <span class="hcount">{stats.distribution[i]}</span>
              </div>
            ))}
          </div>
          <p class="muted small">Win = finishing above 100 chips · Longest streak {stats.maxStreak}</p>
        </section>

        {puzzle && (
          <section class="card recap">
            <h3 class="section-title">Today’s answers</h3>
            <ol>
              {result.turns.map((t, i) => {
                const q = puzzle.questions[i];
                return (
                  <li key={i}>
                    <span class={'rmark ' + (t.correct ? 'ok' : 'bad')}>{t.correct ? <Check size={14} /> : <Close size={14} />}</span>
                    <div>
                      <p class="rq">{q.question}</p>
                      <p class="ra">
                        {q.options[q.correctIndex]}
                        <span class="muted">
                          {' '}
                          · {t.timedOut ? 'out of time' : `staked ${fmt(t.stake)}`}
                          {t.hedge && ` (hedged ${fmt(t.hedge.stake)} on ${'ABCD'[t.hedge.pick]})`} · {t.after >= t.before ? '+' : '−'}
                          {fmt(Math.abs(t.after - t.before))}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
            {!native && (
              <a class="recap-more" href={`${SITE_URL}answers/today/`}>
                Every answer with its fun fact →
              </a>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
