import type { GameState, Puzzle } from '../game/types.ts';
import type { ResultRecord, Stats } from '../data/history.ts';
import { CLASSIC } from '../game/rules.ts';
import { emojiRow } from '../game/share.ts';
import { fromKey } from '../data/date.ts';
import { Header } from '../components/Header.tsx';
import { ArrowRight, Chip, Flame, Help, Star, Gear } from '../components/Icons.tsx';
import { Countdown } from '../components/Countdown.tsx';

interface Props {
  today: string;
  number: number;
  puzzle: Puzzle | null | undefined; // undefined = loading
  progress: GameState | null;
  result: ResultRecord | null;
  stats: Stats;
  onPlay(): void;
  onHowTo(): void;
  onResults(): void;
  onSettings(): void;
  onRollover(): void;
  levels: { packs: number; levels: number; stars: number } | null;
  onLevels(): void;
}

export function Home(p: Props) {
  const date = fromKey(p.today).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div class="screen home">
      <Header
        right={
          <>
            <button class="icon-btn" aria-label="How to play" onClick={p.onHowTo}>
              <Help />
            </button>
            <button class="icon-btn" aria-label="Settings" onClick={p.onSettings}>
              <Gear />
            </button>
          </>
        }
      />
      <main class="home-main">
        <section class="hero">
          <p class="eyebrow">{date}</p>
          <h1 class="display">
            Bet on what
            <br />
            you <em>know.</em>
          </h1>
          <p class="lede">Eight questions. 100 chips. Stake on how sure you are — knowing what you don't know is the skill.</p>
        </section>

        <section class="card today">
          <div class="today-head">
            <span class="puzzle-no">Hunch #{p.number}</span>
            {p.puzzle?.theme && <span class="pill">{p.puzzle.theme}</span>}
            {p.stats.currentStreak > 0 && (
              <span class="streak" title="Current streak">
                <Flame size={16} /> {p.stats.currentStreak}
              </span>
            )}
          </div>

          {p.result ? (
            <>
              <div class="today-result">
                <span class={'big-num' + (p.result.bust ? ' loss' : '')}>
                  {p.result.bust ? 'Bust' : p.result.chips.toLocaleString('en-GB')}
                </span>
                {!p.result.bust && <span class="unit">chips</span>}
              </div>
              <div class="emoji-row" aria-label="Your results">
                {emojiRow(p.result.turns, CLASSIC)}
              </div>
              <p class="muted next">
                Next Hunch in <Countdown onZero={p.onRollover} />
              </p>
              <button class="btn btn-primary" onClick={p.onResults}>
                See results <ArrowRight />
              </button>
            </>
          ) : p.puzzle === undefined ? (
            <div class="skeleton" aria-busy="true" />
          ) : p.puzzle === null ? (
            <p class="muted">No puzzle today — check back tomorrow.</p>
          ) : (
            <>
              <p class="today-meta">
                {p.progress ? (
                  <>
                    Q{p.progress.turns.length + 1} of {p.puzzle.questions.length} · <Chip size={15} class="ico-chip" />{' '}
                    {p.progress.chips} chips
                  </>
                ) : (
                  <>
                    {p.puzzle.questions.length} questions · about {Math.ceil(p.puzzle.questions.length / 2)} minutes
                  </>
                )}
              </p>
              <button class="btn btn-primary btn-xl" onClick={p.onPlay}>
                {p.progress ? 'Continue' : 'Play'} <ArrowRight />
              </button>
            </>
          )}
        </section>

        {p.levels && (
          <button class="card levels-card" onClick={p.onLevels}>
            <span class="levels-card-body">
              <span class="eyebrow">More to play</span>
              <b>Levels</b>
              <span class="muted small">
                {p.levels.packs} packs · {p.levels.levels} levels · <Star size={12} class="on" /> {p.levels.stars}/{p.levels.levels * 3}
              </span>
            </span>
            <span class="levels-card-icons" aria-hidden="true">
              🌍🧪🪐
            </span>
            <ArrowRight />
          </button>
        )}

        {p.stats.played > 0 && (
          <section class="mini-stats" aria-label="Your stats">
            <div>
              <b>{p.stats.played}</b>
              <span>Played</span>
            </div>
            <div>
              <b>{p.stats.winPct}%</b>
              <span>Win</span>
            </div>
            <div>
              <b>{p.stats.best.toLocaleString('en-GB')}</b>
              <span>Best</span>
            </div>
          </section>
        )}
        <nav class="home-links">
          <button class="link" onClick={p.onHowTo}>
            How to play
          </button>
          <a class="link" href={`${import.meta.env.BASE_URL}answers/`}>
            Past answers
          </a>
        </nav>
      </main>
    </div>
  );
}
