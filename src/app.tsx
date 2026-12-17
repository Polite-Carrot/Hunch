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
import { Settings } from './screens/Settings.tsx';
import { Toast } from './components/Toast.tsx';
import { clearTimers } from './components/useQuestionTimer.ts';
import { PackLevels, PackList } from './screens/Levels.tsx';
import { LevelDone } from './screens/LevelDone.tsx';
import {
  clearLevelRun,
  loadLevelProgress,
  loadLevelRun,
  loadPack,
  loadPacks,
  recordLevel,
  saveLevelRun,
  type LevelProgress,
  type LevelRun,
  type Pack,
  type PackMeta,
} from './data/levels.ts';
import { parseChallenge, type Challenge } from './game/challenge.ts';
import { LEVEL_RULES, packStars } from './game/levels.ts';
import { syncReminders } from './services/reminders.ts';
import { maybeAskForReview } from './services/review.ts';

type Route = 'home' | 'howto' | 'game' | 'results' | 'packs' | 'pack' | 'level' | 'leveldone' | 'settings';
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
  // Levels
  const [packs, setPacks] = useState<PackMeta[] | null | undefined>(undefined);
  const [levelProgress, setLevelProgress] = useState<LevelProgress>({});
  const [packId, setPackId] = useState<string | null>(null);
  const [pack, setPack] = useState<Pack | null | undefined>(undefined);
  const [level, setLevel] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [levelEnd, setLevelEnd] = useState<{ state: GameState; prevBest: number | null } | null>(null);
  const [levelStart, setLevelStart] = useState<GameState | null>(null);
  const [run, setRun] = useState<LevelRun | null>(null);
  // A challenge link (?c=pack.level.score) opens that level directly, locked or not.
  const [challenge, setChallenge] = useState<Challenge | null>(() => parseChallenge(location.search));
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

  // Level packs load in idle time after the daily, so Home can show stars without delaying first paint.
  useEffect(() => {
    if (puzzle === undefined || packs !== undefined) return;
    loadPacks().then(setPacks);
    loadLevelProgress().then(setLevelProgress);
    loadLevelRun().then(setRun);
  }, [puzzle]);

  const openPack = (id: string) => {
    setPackId(id);
    setPack(undefined);
    loadPack(id).then(setPack);
    setRoute('pack');
  };

  // Open a challenge once its pack is known.
  useEffect(() => {
    if (!challenge || !packs) return;
    window.history.replaceState(null, '', location.pathname); // keep the link from re-triggering on reload
    const meta = packs.find((p) => p.id === challenge.pack);
    if (!meta || challenge.level >= meta.levels) return setChallenge(null);
    setPackId(meta.id);
    loadPack(meta.id).then((p) => {
      setPack(p);
      if (!p) return;
      setLevel(challenge.level);
      setLevelStart(levelGame(p, challenge.level));
      setAttempt((a) => a + 1);
      setRoute('level');
      showToast(`Challenge: beat ${challenge.score.toLocaleString('en-GB')} chips on ${meta.title} ${challenge.level + 1}`);
    });
  }, [challenge && packs]);

  const levelGame = (p: Pack, i: number) =>
    newGame({ date: `${p.id}-${i + 1}`, number: i + 1, questions: p.levels[i].questions }, LEVEL_RULES);
  /** A saved run only resumes if it's for this level and the level hasn't been re-dealt since. */
  const resumable = (p: Pack, i: number) =>
    run && run.pack === p.id && run.level === i && run.check === p.levels[i].questions[0].question ? run : null;

  const playLevel = (i: number, fresh = false) => {
    if (!pack) return;
    const saved = fresh ? null : resumable(pack, i);
    if (!saved) clearTimers('level:'); // a fresh attempt gets a fresh clock
    if (fresh && run) {
      clearLevelRun();
      setRun(null);
    }
    if (challenge && (challenge.pack !== pack.id || challenge.level !== i)) setChallenge(null);
    setLevel(i);
    setLevelStart(saved ? saved.state : levelGame(pack, i));
    setAttempt((a) => a + 1);
    setRoute('level');
  };
  const finishLevel = async (s: GameState) => {
    if (!packId || !pack) return;
    if (s.status === 'playing') {
      const r: LevelRun = { pack: packId, level, check: pack.levels[level].questions[0].question, state: s };
      setRun(r);
      return saveLevelRun(r);
    }
    setRun(null);
    clearLevelRun();
    const prevBest = levelProgress[packId]?.[level] ?? null;
    setLevelEnd({ state: s, prevBest });
    setLevelProgress(await recordLevel(packId, level, s.status === 'bust' ? 0 : s.chips));
  };
  const packMeta = packs?.find((p) => p.id === packId);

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
      // Shown once, on the first visit, however it's left: it's always there under "How to play".
      await kv.set(SEEN_HOWTO, true);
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
  if (route === 'packs') {
    view = (
      <PackList
        packs={packs}
        progress={levelProgress}
        onPack={openPack}
        onBack={() => setRoute('home')}
      />
    );
  } else if (route === 'pack' && packMeta) {
    view = (
      <PackLevels
        meta={packMeta}
        pack={pack}
        best={levelProgress[packMeta.id] ?? []}
        inProgress={pack && run?.pack === packMeta.id && resumable(pack, run.level) ? run.level : null}
        onLevel={(i) => playLevel(i)}
        onBack={() => setRoute('packs')}
      />
    );
  } else if (route === 'level' && packMeta && pack?.levels[level] && levelStart) {
    view = (
      <Game
        key={`${packMeta.id}-${level}-${attempt}`}
        puzzle={{ date: `${packMeta.id}-${level + 1}`, number: level + 1, theme: packMeta.title, questions: pack.levels[level].questions }}
        rules={LEVEL_RULES}
        initial={levelStart}
        onSave={finishLevel}
        onDone={() => setRoute('leveldone')}
        onQuit={() => setRoute('pack')}
      />
    );
  } else if (route === 'leveldone' && packMeta && levelEnd) {
    view = (
      <LevelDone
        key={`${level}-${attempt}`}
        meta={packMeta}
        level={level}
        state={levelEnd.state}
        prevBest={levelEnd.prevBest}
        challenge={challenge && challenge.pack === packMeta.id && challenge.level === level ? challenge : null}
        onToast={showToast}
        onNext={() => playLevel(level + 1, true)}
        onReplay={() => playLevel(level, true)}
        onBack={() => setRoute('pack')}
      />
    );
  } else if (route === 'settings') {
    view = <Settings onBack={() => setRoute('home')} onHowTo={() => setRoute('howto')} />;
  } else if (route === 'howto') {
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
        onSettings={() => setRoute('settings')}
        onResults={() => setRoute('results')}
        levels={packs ? { packs: packs.length, levels: packs.reduce((n, p) => n + p.levels, 0), stars: packs.reduce((n, p) => n + packStars(levelProgress[p.id] ?? []), 0) } : null}
        onLevels={() => setRoute('packs')}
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
