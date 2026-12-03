import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GameState, Puzzle } from './game/types.ts';
import { CLASSIC } from './game/rules.ts';
import { newGame } from './game/engine.ts';
import { addDays, puzzleNumber, toKey } from './data/date.ts';
import { computeStats, createHistory, type ResultRecord } from './data/history.ts';
import { kv } from './data/storage.ts';
import { puzzles } from './data/puzzles.ts';
import { LAUNCH_DATE } from './config.ts';
import { animate, EASE_OUT } from './services/motion.ts';
import { Home } from './screens/Home.tsx';
import { HowTo } from './screens/HowTo.tsx';
import { Game } from './screens/Game.tsx';
import { Results } from './screens/Results.tsx';
import { Toast } from './components/Toast.tsx';
import { syncReminders } from './services/reminders.ts';
import { maybeAskForReview } from './services/review.ts';

type Route = 'home' | 'howto' | 'game' | 'results';
const history = createHistory(kv);
const SEEN_HOWTO = 'seenHowTo';

/** Today's local date. In dev, `?date=YYYY-MM-DD` time-travels for testing. */
function todayKey(): string {
  if (import.meta.env.DEV) {
    const d = new URLSearchParams(location.search).get('date');
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  }
  return toKey(new Date());
}

export function App() {
  const [today, setToday] = useState(todayKey);
  const [route, setRoute] = useState<Route>('home');
  const [puzzle, setPuzzle] = useState<Puzzle | null | undefined>(undefined);
  const [records, setRecords] = useState<ResultRecord[]>([]);
  const [progress, setProgress] = useState<GameState | null>(null);
  const [fresh, setFresh] = useState(false);
  const [howtoThenPlay, setHowtoThenPlay] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Load everything for the day up front so there are no spinners mid-game.
  useEffect(() => {
    let live = true;
    setPuzzle(undefined);
    Promise.all([puzzles.get(today), history.all(), history.progress(today)]).then(([pz, recs, prog]) => {
      if (!live) return;
      setPuzzle(pz);
      setRecords(recs);
      setProgress(prog);
      // Warm the coming week into the service-worker cache for offline play. Packs are
      // monthly, so in a month's last week this pulls down next month's pack too.
      const idle = (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ?? setTimeout;
      idle(() => {
        puzzles.prefetch(addDays(today, 1));
        puzzles.prefetch(addDays(today, 7));
      });
    });
    return () => {
      live = false;
    };
  }, [today]);

  const result = useMemo(() => records.find((r) => r.date === today && r.mode === CLASSIC.id) ?? null, [records, today]);
  const stats = useMemo(() => computeStats(records, today, CLASSIC.startChips), [records, today]);
  const prevBest = useMemo(
    () => records.filter((r) => r.date !== today).reduce((m, r) => Math.max(m, r.chips), 0),
    [records, today],
  );

  // Keep the next two weeks of 6:30pm reminders in step with today's play (native only).
  const resyncReminders = useCallback(() => {
    syncReminders(today, !!result, stats.currentStreak);
  }, [today, result, stats.currentStreak]);
  useEffect(() => {
    if (puzzle !== undefined) resyncReminders();
  }, [puzzle, resyncReminders]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const rollover = useCallback(() => {
    const k = todayKey();
    if (k !== today) {
      setToday(k);
      setRoute('home');
    }
  }, [today]);

  // Day changes while the app sat in the background.
  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && rollover();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [rollover]);

  const play = async () => {
    if (result) return setRoute('results');
    if (!(await kv.get<boolean>(SEEN_HOWTO))) {
      setHowtoThenPlay(true);
      return setRoute('howto');
    }
    setRoute('game');
  };

  const save = async (s: GameState) => {
    if (s.status === 'playing') {
      setProgress(s);
      await history.saveProgress(s);
    } else {
      await history.record(s);
      const all = await history.all();
      setRecords(all);
      setProgress(null);
      setFresh(true);
      // Store review sheet, after the results have counted up (native only, rate-limited).
      const won = s.status === 'done' && s.chips > CLASSIC.startChips;
      setTimeout(() => maybeAskForReview(all.filter((r) => r.mode === CLASSIC.id).length, won), 3000);
    }
  };

  // Screen-to-screen entrance (transform/opacity only).
  const host = useRef<HTMLDivElement>(null);
  const firstPaint = useRef(true);
  useLayoutEffect(() => {
    // The first screen replaces identical static HTML, so don't fade it in.
    if (firstPaint.current) return void (firstPaint.current = false);
    animate(host.current?.firstElementChild, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
      duration: 260,
      easing: EASE_OUT,
    });
  }, [route]);

  const number = puzzle?.number ?? puzzleNumber(today, LAUNCH_DATE);

  let view;
  if (route === 'howto') {
    view = (
      <HowTo
        cta={howtoThenPlay ? 'Let’s play' : 'Got it'}
        onClose={() => {
          kv.set(SEEN_HOWTO, true);
          setRoute(howtoThenPlay ? 'game' : 'home');
          setHowtoThenPlay(false);
        }}
      />
    );
  } else if (route === 'game' && puzzle) {
    view = (
      <Game
        puzzle={puzzle}
        rules={CLASSIC}
        initial={progress ?? newGame(puzzle, CLASSIC)}
        onSave={save}
        onDone={() => setRoute('results')}
        onQuit={() => setRoute('home')}
      />
    );
  } else if (route === 'results' && result) {
    view = (
      <Results
        result={result}
        puzzle={puzzle ?? null}
        stats={stats}
        prevBest={prevBest}
        fresh={fresh}
        onHome={() => {
          setFresh(false);
          setRoute('home');
        }}
        onToast={showToast}
        onRollover={rollover}
        onRemindersOn={resyncReminders}
      />
    );
  } else {
    view = (
      <Home
        today={today}
        number={number}
        puzzle={puzzle}
        progress={progress}
        result={result}
        stats={stats}
        onPlay={play}
        onHowTo={() => setRoute('howto')}
        onResults={() => setRoute('results')}
        onRollover={rollover}
      />
    );
  }

  return (
    <>
      <div class="app" ref={host}>
        {view}
      </div>
      <Toast message={toast} />
    </>
  );
}
