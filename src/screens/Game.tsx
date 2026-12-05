import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameState, Puzzle } from '../game/types.ts';
import type { Rules } from '../game/rules.ts';
import { clampStake, lockIn, minStake, quickStake, settle, splitStake, tileFor, timeOut } from '../game/engine.ts';
import { useQuestionTimer } from '../components/useQuestionTimer.ts';
import { Header, SoundToggle } from '../components/Header.tsx';
import * as sound from '../services/sound.ts';
import { ArrowRight, Check, Close } from '../components/Icons.tsx';
import { ChipStack, discsFor, potDiscs } from '../components/ChipStack.tsx';
import { dealerSweep, pushPot, PUSH_MS } from '../components/dealerArm.ts';
import { useCountUp } from '../components/useCountUp.ts';
import { Burst } from '../components/Burst.tsx';
import { animate, EASE_OUT, reducedMotion } from '../services/motion.ts';
import * as haptics from '../services/haptics.ts';

type Phase = 'pick' | 'locking' | 'reveal';

const ODDS_LABEL: Record<number, string> = { 1: 'Evens', 2: '2/1', 3: '3/1' };
const LETTERS = ['A', 'B', 'C', 'D'];
/** A losing pot waits for the dealer's rake rather than sliding off on its own. */
const LOST = ' lost raking';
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
  // Hedge: optional second answer taking `share` of the stake.
  const [hedging, setHedging] = useState(false);
  const [hedge, setHedge] = useState<number | null>(null);
  const [share, setShare] = useState(rules.hedge.min);
  // After a reveal the header keeps the old count until the dealer has paid out (or raked).
  const [paid, setPaid] = useState(false);

  const total = Math.min(rules.questions, puzzle.questions.length);
  const qIndex = phase === 'pick' ? state.turns.length : state.turns.length - 1;
  const q = puzzle.questions[qIndex];
  const turn = phase === 'pick' ? null : state.turns[qIndex];
  const over = state.status !== 'playing';

  // The header counter holds the old value until the reveal lands.
  const settling = phase === 'locking' || (phase === 'reveal' && !paid);
  const displayChips = settling && turn ? turn.before : state.chips;
  const shown = useCountUp(displayChips);

  const screen = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const counter = useRef<HTMLDivElement>(null);
  const pot = useRef<HTMLSpanElement>(null);
  const tilePot = useRef<HTMLSpanElement>(null);
  const hedgePot = useRef<HTMLSpanElement>(null);
  const potFrom = useRef<DOMRect | null>(null);

  // Chips as discs: a fixed number of discs for this question is split between
  // the player's stack (header) and the pot, so staking visibly moves chips across.
  const MAX_DISCS = 10;
  const base = turn ? turn.before : state.chips;
  const totalDiscs = discsFor(base, MAX_DISCS);
  const potN = potDiscs(turn ? turn.stake : stake, base, totalDiscs);
  const hedgedNow = turn ? !!turn.hedge : hedge !== null;
  const hedgeShare = turn?.hedge ? turn.hedge.stake / turn.stake : share;
  const hedgeN = hedgedNow ? Math.max(1, Math.round(potN * hedgeShare)) : 0;
  const mainN = Math.max(1, potN - hedgeN);
  const net = turn ? turn.after - turn.before : 0;
  const hedgePick = turn ? (turn.hedge?.pick ?? null) : hedge;
  const stackN =
    phase === 'reveal' && paid ? discsFor(state.chips, MAX_DISCS) : settling || pick !== null ? totalDiscs - potN : totalDiscs;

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
    if (hedging && pick !== null) {
      // In hedge mode taps set (or clear) the second answer; the main pick stays.
      if (i === pick) return;
      haptics.tick();
      sound.tap();
      setHedge(hedge === i ? null : i);
      return;
    }
    if (pick === null) haptics.tick();
    sound.tap();
    setPick(i);
    if (hedge === i) setHedge(null);
  };

  const toggleHedge = () => {
    haptics.tick();
    if (hedging) {
      setHedging(false);
      setHedge(null);
    } else setHedging(true);
  };

  const setStakeTicked = (v: number) => {
    const next = clampStake(v, state.chips, rules);
    // A haptic tick for every 5% of the stack moved, like detents on a dial.
    // One haptic click per chip that moves between the stack and the pot.
    if (potDiscs(next, state.chips, totalDiscs) !== potDiscs(stake, state.chips, totalDiscs)) {
      haptics.tick();
      sound.chip();
    }
    setStake(next);
  };

  // The clock: runs only while picking. Out of time with an answer picked locks that bet in;
  // with nothing picked, the minimum stake is lost.
  const clock = useQuestionTimer(
    phase === 'pick' && !over && rules.seconds > 0 ? `${state.mode}:${state.date}:${qIndex}` : null,
    rules.seconds,
    () => {
      if (phase !== 'pick') return;
      haptics.notify('ERROR');
      if (pick !== null) return lock();
      const next = timeOut(state, puzzle, rules);
      onSave(next);
      setState(next);
      setPaid(false);
      setPhase('reveal');
    },
  );
  const hurry = phase === 'pick' && rules.seconds > 0 && clock.left <= 5;
  useEffect(() => {
    if (hurry && clock.left > 0) {
      sound.tick();
      haptics.tick();
    }
  }, [hurry && clock.left]);

  const lock = () => {
    if (pick === null || phase !== 'pick') return;
    const next = lockIn(state, puzzle, rules, pick, stake, hedge !== null ? { pick: hedge, share } : undefined);
    const potRect = pot.current?.getBoundingClientRect();
    potFrom.current = potRect && potRect.width > 0 ? potRect : null; // hidden while choosing a hedge: no push
    haptics.impact();
    onSave(next);
    setState(next);
    setPhase('locking');
  };

  // The dealer's arm pushes the pot from the stake panel onto the chosen answer.
  useLayoutEffect(() => {
    if (phase !== 'locking') return;
    const el = tilePot.current;
    const from = potFrom.current;
    if (!el || !from || reducedMotion() || !el.animate) return;
    let live = true;
    pushPot(el, from, () => {
      haptics.tick();
      sound.slide();
    }).then(() => {
      if (!live) return;
      haptics.impact();
      sound.clatter(3);
      animate(tiles.current[pick ?? 0], [{ transform: 'scale(1)' }, { transform: 'scale(.96)' }, { transform: 'scale(1)' }], {
        duration: 260,
        easing: EASE_OUT,
      });
    });
    return () => {
      live = false;
      document.querySelector('.arm-layer')?.remove();
      el.style.visibility = '';
    };
  }, [phase]);

  // Dramatic beat (after the pot lands), then reveal.
  useEffect(() => {
    if (phase !== 'locking') return;
    const id = setTimeout(() => setPhase('reveal'), reducedMotion() ? 150 : PUSH_MS + 350);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'reveal' || !turn) return;
    const flip = [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)', offset: 0.45 }, { transform: 'rotateY(0)' }];
    animate(tiles.current[turn.pick], flip, { duration: 520, easing: 'ease-in-out' });
    if (turn.hedge) animate(tiles.current[turn.hedge.pick], flip, { duration: 520, delay: 120, easing: 'ease-in-out' });
    if (q.correctIndex !== turn.pick && q.correctIndex !== turn.hedge?.pick)
      animate(tiles.current[q.correctIndex], flip, { duration: 520, delay: 220, easing: 'ease-in-out' });
    // On short screens the reveal sheet can cover the answer: bring it into view.
    tiles.current[q.correctIndex]?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    haptics.notify(turn.after > turn.before ? 'SUCCESS' : 'ERROR');
    if (state.status === 'bust') {
      animate(screen.current, [0, -10, 9, -7, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), {
        duration: 480,
        easing: 'ease-out',
      });
    }
  }, [phase]);

  // Settle up: the dealer rakes losing chips back, then pushes any winnings into your stack.
  useEffect(() => {
    if (phase !== 'reveal' || !turn) return;
    const correct = q.correctIndex;
    const pots = [
      { el: tilePot.current, won: turn.pick === correct },
      { el: turn.hedge ? hedgePot.current : null, won: turn.hedge?.pick === correct },
    ].filter((p): p is { el: HTMLSpanElement; won: boolean } => !!p.el);
    const winner = pots.find((p) => p.won);
    const losers = pots.filter((p) => !p.won);
    const big = turn.stake >= turn.before / 2;
    const popCounter = () =>
      animate(counter.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], {
        duration: 420,
        easing: EASE_OUT,
      });
    const land = () => {
      setPaid(true);
      popCounter();
      if (winner) sound.win(big);
    };
    if (!winner) (state.status === 'bust' ? sound.bust : sound.lose)();
    if (pots.length === 0) {
      setPaid(true); // timed out: nothing on the table, the forfeit is just taken
      popCounter();
      return;
    }

    if (reducedMotion() || !document.body.animate) {
      losers.forEach((p) => (p.el.style.visibility = 'hidden'));
      land();
      return;
    }
    let live = true;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(700); // let the tiles flip first
      for (const [i, p] of losers.entries()) {
        if (!live) return;
        if (!winner && i === 0) {
          setPaid(true); // nothing coming back: the count drops as the dealer takes the chips
          popCounter();
        }
        await dealerSweep(p.el, 'rake', { onGrab: () => sound.slide(0.45) });
      }
      if (!live || !winner) return;
      const stack = counter.current?.querySelector('.stack')?.getBoundingClientRect();
      await dealerSweep(winner.el, 'pay', {
        to: stack,
        onGrab: () => sound.slide(),
        onLand: () => live && land(),
      });
    })();
    return () => {
      live = false;
      document.querySelectorAll('.arm-layer').forEach((l) => l.remove());
    };
  }, [phase]);

  const next = () => {
    if (over) return onDone();
    setPaid(false);
    setPick(null);
    setHedging(false);
    setHedge(null);
    setShare(rules.hedge.min);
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
    if (phase === 'pick') return c + (pick === i ? ' picked' : hedge === i ? ' hedged' : hedging && pick !== null ? ' hedge-target' : '');
    if (phase === 'locking') return c + (turn?.pick === i ? ' picked locking' : hedgePick === i ? ' hedged locking' : ' dim');
    if (i === q.correctIndex) return c + ' is-correct';
    if (i === turn?.pick || i === hedgePick) return c + ' is-wrong';
    return c + ' dim';
  };

  const split = splitStake(stake, share);
  const outcome = (answer: number) =>
    pick === null ? 0 : settle(pick, stake, hedge !== null ? { pick: hedge, stake: split.hedge } : undefined, answer, q.odds);

  const minS = minStake(state.chips, rules);
  const forced = minS >= state.chips;
  const pct = forced ? 100 : ((stake - minS) / (state.chips - minS)) * 100;

  return (
    <div class="screen game" ref={screen}>
      <Header
        left={
          <>
            <button class="icon-btn" aria-label="Back to home" onClick={onQuit}>
              <Close />
            </button>
            <SoundToggle />
          </>
        }
        right={
          <div class="counter" ref={counter} aria-live="polite" aria-label={`${displayChips} chips`}>
            <ChipStack n={stackN} max={MAX_DISCS} class="stack-sm" />
            <span class="counter-n">{fmt(shown)}</span>
            {phase === 'reveal' && turn && (
              <span key={qIndex} class={'delta ' + (net >= 0 ? 'up' : 'down')}>
                {signed(net)}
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
            {rules.seconds > 0 && (
              <span
                class={'clock' + (hurry ? ' hurry' : '') + (phase === 'pick' ? '' : ' stopped')}
                role="timer"
                aria-label={`${clock.left} seconds left`}
              >
                <svg viewBox="0 0 36 36" aria-hidden="true">
                  <circle class="clock-track" cx="18" cy="18" r="15.5" />
                  <circle
                    class="clock-fill"
                    ref={clock.ring}
                    cx="18"
                    cy="18"
                    r="15.5"
                    style={{ strokeDasharray: clock.circumference }}
                  />
                </svg>
                <b>{phase === 'pick' ? clock.left : ''}</b>
              </span>
            )}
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
                aria-pressed={pick === i || turn?.pick === i || hedgePick === i}
                disabled={phase !== 'pick'}
                onClick={() => choose(i)}
              >
                <span class="tile-top">
                  <span class="letter">{LETTERS[i]}</span>
                  {phase === 'reveal' && i === q.correctIndex && (
                    <span class="mark ok">
                      <Check size={16} />
                    </span>
                  )}
                  {hedgePick === i && phase !== 'reveal' && <span class="hedge-badge">{Math.round(hedgeShare * 100)}%</span>}
                  {phase === 'reveal' && (i === turn?.pick || i === hedgePick) && i !== q.correctIndex && (
                    <span class="mark bad">
                      <Close size={16} />
                    </span>
                  )}
                </span>
                <span class="opt">{opt}</span>
                <span class="spot" aria-hidden="true">
                  {turn && turn.pick === i && (
                    <ChipStack
                      n={mainN}
                      max={Math.max(mainN, 1)}
                      class={'stack-tile pot-tone' + (phase === 'reveal' ? (i === q.correctIndex ? ' won' : LOST) : '')}
                      innerRef={tilePot}
                    />
                  )}
                  {turn?.hedge && turn.hedge.pick === i && (
                    <ChipStack
                      n={hedgeN}
                      max={Math.max(hedgeN, 1)}
                      class={'stack-tile pot-tone hedge-pot' + (phase === 'reveal' ? (i === q.correctIndex ? ' won' : LOST) : '')}
                      innerRef={hedgePot}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </main>

      <footer class="sheet-wrap">
        {phase === 'pick' && pick === null && <p class="hint">Pick an answer, then place your stake</p>}

        {phase === 'pick' && pick !== null && (
          <section class={'sheet stake' + (hedging && hedge === null ? ' choosing' : '')} aria-label="Stake">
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
                {hedge === null ? (
                  <>
                    <span class="label">To win</span>
                    <b>{signed(settle(pick, stake, undefined, pick, q.odds))}</b>
                  </>
                ) : (
                  <>
                    <span class="label">If {LETTERS[pick]}</span>
                    <b class={outcome(pick) >= 0 ? '' : 'neg'}>{signed(outcome(pick))}</b>
                    <span class="label">If {LETTERS[hedge]}</span>
                    <b class={outcome(hedge) >= 0 ? '' : 'neg'}>{signed(outcome(hedge))}</b>
                  </>
                )}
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
            <div class="hedge-row">
              {hedging && hedge !== null ? (
                <>
                  <span class="hedge-side">
                    {LETTERS[pick]} <b>{fmt(split.main)}</b>
                  </span>
                  <input
                    class="slider slider-hedge"
                    type="range"
                    min={rules.hedge.min * 100}
                    max={rules.hedge.max * 100}
                    step={rules.hedge.step * 100}
                    value={Math.round(share * 100)}
                    style={{ '--p': `${((share - rules.hedge.min) / (rules.hedge.max - rules.hedge.min)) * 100}%` }}
                    aria-label={`Hedge: share of stake on ${LETTERS[hedge]}`}
                    aria-valuetext={`${Math.round(share * 100)}% on ${LETTERS[hedge]}`}
                    onInput={(e) => {
                      haptics.tick();
                      setShare(+(e.currentTarget as HTMLInputElement).value / 100);
                    }}
                  />
                  <span class="hedge-side">
                    <b>{fmt(split.hedge)}</b> {LETTERS[hedge]}
                  </span>
                </>
              ) : (
                <span class="hedge-hint">{hedging ? 'Tap a second answer to hedge' : 'Not sure? Split your stake across two answers.'}</span>
              )}
              <button class={'chip-btn hedge-btn' + (hedging ? ' on' : '')} onClick={toggleHedge} disabled={stake < 2} aria-pressed={hedging}>
                {hedging ? 'Remove' : 'Hedge'}
              </button>
            </div>
            <button class="btn btn-primary btn-xl" onClick={lock}>
              Lock in {LETTERS[pick]}
              {hedge !== null && ` + ${LETTERS[hedge]}`} · {fmt(stake)}
            </button>
          </section>
        )}

        {phase === 'locking' && <p class="hint locking-hint">Locked in…</p>}

        {phase === 'reveal' && turn && (
          <section class={'sheet reveal ' + (net >= 0 ? 'good' : 'bad')} aria-live="assertive">
            {turn.pick === q.correctIndex && !turn.hedge && turn.stake === turn.before && <Burst />}
            <div class="reveal-top">
              <h3>{revealLine(turn, q.correctIndex, state.status === 'bust')}</h3>
              <span class="reveal-delta">{signed(net)}</span>
            </div>
            {turn.pick !== q.correctIndex && (
              <p class="answer-was">
                {turn.timedOut && <>No answer picked: {fmt(turn.stake)} chips forfeited. </>}
                It was <b>{q.options[q.correctIndex]}</b>
                {turn.hedge?.pick === q.correctIndex &&
                  (net < 0 ? <> · your hedge saved you {fmt(turn.stake + net)}</> : <> · your hedge paid {signed(net)}</>)}
              </p>
            )}
            {turn.hedge && turn.pick === q.correctIndex && (
              <p class="answer-was">
                Your hedge on {LETTERS[turn.hedge.pick]} cost <b>{fmt(turn.hedge.stake)}</b>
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

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n));

function revealLine(
  turn: { pick: number; stake: number; before: number; hedge?: { pick: number }; timedOut?: true },
  correct: number,
  bust: boolean,
): string {
  if (turn.timedOut) return bust ? 'Out of time — bust!' : 'Out of time';
  if (bust) return 'Bust!';
  if (turn.pick === correct) return turn.hedge ? 'Correct!' : pickLine(turn.stake, turn.before);
  if (turn.hedge?.pick === correct) return 'Saved by the hedge';
  return 'Not this time';
}

function pickLine(stake: number, before: number): string {
  if (stake === before) return 'All in — and right!';
  if (stake >= before / 2) return 'Big call. Nailed it.';
  return 'Correct!';
}
