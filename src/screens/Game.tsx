import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameState, Puzzle } from '../game/types.ts';
import type { Rules } from '../game/rules.ts';
import { clampStake, lockIn, minStake, payout, quickStake, tileFor } from '../game/engine.ts';
import { Header } from '../components/Header.tsx';
import { ArrowRight, Check, Close } from '../components/Icons.tsx';
import { ChipStack, discsFor, potDiscs } from '../components/ChipStack.tsx';
import { useCountUp } from '../components/useCountUp.ts';
import { Burst } from '../components/Burst.tsx';
import { animate, EASE_OUT, reducedMotion } from '../services/motion.ts';
import * as haptics from '../services/haptics.ts';

type Phase = 'pick' | 'locking' | 'reveal';

const ODDS_LABEL: Record<number, string> = { 1: 'Evens', 2: '2/1', 3: '3/1' };
const LETTERS = ['A', 'B', 'C', 'D'];
const fmt = (n: number) => n.toLocaleString('en-GB');

interface Props {
  puzzle: Puzzle;
  rules: Rules;
  initial: GameState;
  /** Persist after every lock-in (progress or final result). */
  onSave(state: GameState): void;
  onDone(): void;
  onQuit(): void;
}

export function Game({ puzzle, rules, initial, onSave, onDone, onQuit }: Props) {
  const [state, setState] = useState(initial);
  const [phase, setPhase] = useState<Phase>('pick');
  const [pick, setPick] = useState<number | null>(null);
  const [stake, setStake] = useState(() => minStake(initial.chips, rules));

  const total = Math.min(rules.questions, puzzle.questions.length);
  const qIndex = phase === 'pick' ? state.turns.length : state.turns.length - 1;
  const q = puzzle.questions[qIndex];
  const turn = phase === 'pick' ? null : state.turns[qIndex];
  const over = state.status !== 'playing';

  // The header counter holds the old value until the reveal lands.
  const displayChips = phase === 'locking' && turn ? turn.before : state.chips;
  const shown = useCountUp(displayChips);

  const screen = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const counter = useRef<HTMLDivElement>(null);
  const pot = useRef<HTMLSpanElement>(null);
  const tilePot = useRef<HTMLSpanElement>(null);
  const potFrom = useRef<DOMRect | null>(null);

  // Chips as discs: a fixed number of discs for this question is split between
  // the player's stack (header) and the pot, so staking visibly moves chips across.
  const MAX_DISCS = 10;
  const base = turn ? turn.before : state.chips;
  const totalDiscs = discsFor(base, MAX_DISCS);
  const potN = potDiscs(turn ? turn.stake : stake, base, totalDiscs);
  const stackN =
    phase === 'reveal' ? discsFor(state.chips, MAX_DISCS) : phase === 'locking' || pick !== null ? totalDiscs - potN : totalDiscs;

  // Slide each new question in.
  useLayoutEffect(() => {
    if (phase !== 'pick') return;
    animate(body.current, [{ transform: 'translateX(28px)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
      duration: 320,
      easing: EASE_OUT,
    });
  }, [qIndex, phase === 'pick']);

  const choose = (i: number) => {
    if (phase !== 'pick') return;
    if (pick === null) haptics.tick();
    setPick(i);
  };

  const setStakeTicked = (v: number) => {
    const next = clampStake(v, state.chips, rules);
    // A haptic tick for every 5% of the stack moved, like detents on a dial.
    // One haptic click per chip that moves between the stack and the pot.
    if (potDiscs(next, state.chips, totalDiscs) !== potDiscs(stake, state.chips, totalDiscs)) haptics.tick();
    setStake(next);
  };

  const lock = () => {
    if (pick === null || phase !== 'pick') return;
    const next = lockIn(state, puzzle, rules, pick, stake);
    potFrom.current = pot.current?.getBoundingClientRect() ?? null;
    haptics.impact();
    onSave(next);
    setState(next);
    setPhase('locking');
  };

  // Push the pot: fly the chips from the stake panel onto the chosen answer.
  // A fixed-position ghost does the flight so the scrolling question area can't clip it.
  useLayoutEffect(() => {
    if (phase !== 'locking') return;
    const el = tilePot.current;
    const from = potFrom.current;
    if (!el || !from || reducedMotion() || !el.animate) return;
    const to = el.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.classList.add('pot-ghost');
    Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px` });
    document.body.appendChild(ghost);
    el.style.visibility = 'hidden';
    const dx = from.right - to.right; // align right edges: the pot sits right-aligned in both places
    const dy = from.bottom - to.bottom;
    const s = from.width / to.width || 1; // chip width ratio (stack heights differ)
    const flight = ghost.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
        { transform: `translate(${dx * 0.4}px, ${Math.min(dy * 0.4, 0) - 56}px) scale(${(s + 1) / 2 + 0.1})`, offset: 0.55 },
        { transform: 'none' },
      ],
      { duration: 560, easing: 'cubic-bezier(.3,.7,.25,1)' },
    );
    const land = () => {
      ghost.remove();
      el.style.visibility = '';
    };
    flight.onfinish = () => {
      land();
      haptics.tick();
      animate(tiles.current[pick ?? 0], [{ transform: 'scale(1)' }, { transform: 'scale(.97)' }, { transform: 'scale(1)' }], {
        duration: 240,
        easing: EASE_OUT,
      });
    };
    return () => {
      flight.cancel();
      land();
    };
  }, [phase]);

  // Dramatic beat (after the pot lands), then reveal.
  useEffect(() => {
    if (phase !== 'locking') return;
    const id = setTimeout(() => setPhase('reveal'), reducedMotion() ? 150 : 1050);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'reveal' || !turn) return;
    const flip = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)', offset: 0.45 }, { transform: 'rotateX(0)' }];
    animate(tiles.current[turn.pick], flip, { duration: 520, easing: 'ease-in-out' });
    if (!turn.correct) animate(tiles.current[q.correctIndex], flip, { duration: 520, delay: 220, easing: 'ease-in-out' });
    animate(counter.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
      duration: 420,
      easing: EASE_OUT,
    });
    // On short screens the reveal sheet can cover the answer: bring it into view.
    tiles.current[q.correctIndex]?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    haptics.notify(turn.correct ? 'SUCCESS' : 'ERROR');
    if (state.status === 'bust') {
      animate(screen.current, [0, -10, 9, -7, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), {
        duration: 480,
        easing: 'ease-out',
      });
    }
  }, [phase]);

  const next = () => {
    if (over) return onDone();
    setPick(null);
    setStake(minStake(state.chips, rules));
    setPhase('pick');
  };

  // Keyboard: 1–4 / A–D to pick, Enter to lock / continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.key !== 'Enter') return;
      const k = e.key.toLowerCase();
      const n = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (n >= 0 && phase === 'pick') choose(n);
      else if (k === 'enter') {
        if (phase === 'pick' && pick !== null) lock();
        else if (phase === 'reveal') next();
        else return;
        e.preventDefault();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const tileClass = (i: number) => {
    let c = 'tile';
    if (phase === 'pick') return c + (pick === i ? ' picked' : '');
    if (phase === 'locking') return c + (turn?.pick === i ? ' picked locking' : ' dim');
    if (i === q.correctIndex) return c + ' is-correct';
    if (i === turn?.pick) return c + ' is-wrong';
    return c + ' dim';
  };

  const minS = minStake(state.chips, rules);
  const forced = minS >= state.chips;
  const pct = forced ? 100 : ((stake - minS) / (state.chips - minS)) * 100;

  return (
    <div class="screen game" ref={screen}>
      <Header
        left={
          <button class="icon-btn" aria-label="Back to home" onClick={onQuit}>
            <Close />
          </button>
        }
        right={
          <div class="counter" ref={counter} aria-live="polite" aria-label={`${displayChips} chips`}>
            <ChipStack n={stackN} max={MAX_DISCS} class="stack-sm" />
            <span class="counter-n">{fmt(shown)}</span>
            {phase === 'reveal' && turn && (
              <span key={qIndex} class={'delta ' + (turn.correct ? 'up' : 'down')}>
                {turn.correct ? '+' : '−'}
                {fmt(Math.abs(turn.after - turn.before))}
              </span>
            )}
          </div>
        }
      />

      <div class="progress" aria-label={`Question ${qIndex + 1} of ${total}`}>
        {Array.from({ length: total }, (_, i) => {
          const t = state.turns[i];
          const done = t && (i < qIndex || phase === 'reveal');
          return <span key={i} class={'pdot' + (done ? ' ' + tileFor(t, rules) : i === qIndex ? ' now' : '')} />;
        })}
      </div>

      <main class="game-main">
        <div class="qbody" ref={body} key={qIndex}>
          <div class="qmeta">
            <span class="qnum">
              Q{qIndex + 1}
              <span class="muted">/{total}</span>
            </span>
            <span class="cat">{q.category}</span>
            <span class={'odds odds-' + q.odds} title="Payout odds">
              {ODDS_LABEL[q.odds]}
            </span>
          </div>
          <h2 class="question">{q.question}</h2>
          <div class="tiles" role="group" aria-label="Answers">
            {q.options.map((opt, i) => (
              <button
                key={i}
                ref={(el) => {
                  tiles.current[i] = el;
                }}
                class={tileClass(i)}
                aria-pressed={pick === i || turn?.pick === i}
                disabled={phase !== 'pick'}
                onClick={() => choose(i)}
              >
                <span class="letter">{LETTERS[i]}</span>
                <span class="opt">{opt}</span>
                {turn && turn.pick === i && (
                  <ChipStack
                    n={potN}
                    max={Math.max(potN, 1)}
                    class={'stack-tile pot-tone' + (phase === 'reveal' ? (turn.correct ? ' won' : ' lost') : '')}
                    innerRef={tilePot}
                  />
                )}
                {phase === 'reveal' && i === q.correctIndex && (
                  <span class="mark ok">
                    <Check size={18} />
                  </span>
                )}
                {phase === 'reveal' && i === turn?.pick && !turn.correct && (
                  <span class="mark bad">
                    <Close size={18} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </main>

      <footer class="sheet-wrap">
        {phase === 'pick' && pick === null && <p class="hint">Pick an answer, then place your stake</p>}

        {phase === 'pick' && pick !== null && (
          <section class="sheet stake" aria-label="Stake">
            <div class="stake-top">
              <div>
                <span class="label">Stake</span>
                <div class="stake-n">
                  {fmt(stake)}
                  <span class="unit">{stake === state.chips ? 'all in' : 'chips'}</span>
                </div>
              </div>
              <ChipStack n={potN} max={MAX_DISCS} class="stack-pot pot-tone" innerRef={pot} />
              <div class="to-win">
                <span class="label">To win</span>
                <b>+{fmt(payout(stake, q.odds))}</b>
              </div>
            </div>
            <input
              class="slider"
              type="range"
              min={minS}
              max={state.chips}
              step={1}
              value={stake}
              disabled={forced}
              style={{ '--p': `${pct}%` }}
              aria-label="Stake amount"
              aria-valuetext={`${stake} chips`}
              onInput={(e) => setStakeTicked(+(e.currentTarget as HTMLInputElement).value)}
            />
            <div class="quick">
              {rules.quickStakes.map((qs) => {
                const v = quickStake(qs.value, state.chips, rules);
                return (
                  <button
                    key={qs.label}
                    class={'chip-btn' + (stake === v ? ' on' : '') + (qs.value === 1 ? ' allin' : '')}
                    onClick={() => {
                      haptics.tick();
                      setStake(v);
                    }}
                  >
                    {qs.label}
                  </button>
                );
              })}
            </div>
            <button class="btn btn-primary btn-xl" onClick={lock}>
              Lock in {LETTERS[pick]} · {fmt(stake)}
            </button>
          </section>
        )}

        {phase === 'locking' && <p class="hint locking-hint">Locked in…</p>}

        {phase === 'reveal' && turn && (
          <section class={'sheet reveal ' + (turn.correct ? 'good' : 'bad')} aria-live="assertive">
            {turn.correct && turn.stake === turn.before && <Burst />}
            <div class="reveal-top">
              <h3>{state.status === 'bust' ? 'Bust!' : turn.correct ? pickLine(turn.stake, turn.before) : 'Not this time'}</h3>
              <span class="reveal-delta">
                {turn.correct ? '+' : '−'}
                {fmt(Math.abs(turn.after - turn.before))}
              </span>
            </div>
            {!turn.correct && (
              <p class="answer-was">
                It was <b>{q.options[q.correctIndex]}</b>
              </p>
            )}
            <p class="fact">{q.funFact}</p>
            <button class="btn btn-primary btn-xl" onClick={next} autoFocus>
              {over ? 'See results' : 'Next question'} <ArrowRight />
            </button>
          </section>
        )}
      </footer>
    </div>
  );
}

function pickLine(stake: number, before: number): string {
  if (stake === before) return 'All in — and right!';
  if (stake >= before / 2) return 'Big call. Nailed it.';
  return 'Correct!';
}
