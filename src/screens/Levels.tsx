import type { Pack, PackMeta, LevelProgress } from '../data/levels.ts';
import { isUnlocked, packStars, starsFor, type Stars } from '../game/levels.ts';
import { Header, SoundToggle, ThemeToggle } from '../components/Header.tsx';
import { ArrowLeft, ArrowRight, Lock, Star } from '../components/Icons.tsx';

export function StarRow({ n, size = 16, class: c = '' }: { n: Stars; size?: number; class?: string }) {
  return (
    <span class={'stars ' + c} aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} size={size} class={i < n ? 'on' : 'off'} />
      ))}
    </span>
  );
}

const Back = ({ onBack, label }: { onBack(): void; label: string }) => (
  <button class="icon-btn" aria-label={label} onClick={onBack}>
    <ArrowLeft />
  </button>
);

interface ListProps {
  packs: PackMeta[] | null | undefined; // undefined = loading, null = offline
  progress: LevelProgress;
  onPack(id: string): void;
  onBack(): void;
}

/** All packs, with stars collected. */
export function PackList({ packs, progress, onPack, onBack }: ListProps) {
  return (
    <div class="screen levels">
      <Header left={<Back onBack={onBack} label="Back to home" />} right={<><SoundToggle /><ThemeToggle /></>} />
      <main class="levels-main">
        <section class="levels-head">
          <p class="eyebrow">Levels</p>
          <h1 class="display sm">Pick a pack.</h1>
          <p class="lede">Same 100 chips, eight questions a level. Finish for ★, reach 200 for ★★, 400 for ★★★.</p>
        </section>
        {packs === undefined ? (
          <div class="skeleton" aria-busy="true" />
        ) : packs === null ? (
          <p class="muted">Couldn’t load levels. Check your connection and try again.</p>
        ) : (
          <ul class="pack-list">
            {packs.map((p) => {
              const best = progress[p.id] ?? [];
              const stars = packStars(best);
              const cleared = best.filter((c) => starsFor(c) > 0).length;
              return (
                <li key={p.id}>
                  <button class="pack-card" style={{ '--pack': p.colour }} onClick={() => onPack(p.id)}>
                    <span class="pack-ico" aria-hidden="true">
                      {p.icon}
                    </span>
                    <span class="pack-body">
                      <b>{p.title}</b>
                      <span class="muted small">{p.blurb}</span>
                      <span class="pack-bar" aria-hidden="true">
                        <i style={{ transform: `scaleX(${cleared / p.levels})` }} />
                      </span>
                    </span>
                    <span class="pack-stars">
                      <Star size={14} class="on" /> {stars}/{p.levels * 3}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

interface PackProps {
  meta: PackMeta;
  pack: Pack | null | undefined;
  best: (number | null)[];
  /** Level with a saved run in this pack, if any. */
  inProgress: number | null;
  onLevel(i: number): void;
  onBack(): void;
}

/** One pack's levels as a grid. */
export function PackLevels({ meta, pack, best, inProgress, onLevel, onBack }: PackProps) {
  const next = inProgress ?? Array.from({ length: meta.levels }, (_, i) => i).find((i) => isUnlocked(best, i) && best[i] == null);
  return (
    <div class="screen levels" style={{ '--pack': meta.colour }}>
      <Header left={<Back onBack={onBack} label="Back to packs" />} right={<><SoundToggle /><ThemeToggle /></>} />
      <main class="levels-main">
        <section class="levels-head">
          <p class="eyebrow">
            {meta.icon} {meta.title}
          </p>
          <h1 class="display sm">{meta.blurb}.</h1>
          <p class="lede">
            <Star size={15} class="on" /> {packStars(best)} of {meta.levels * 3} stars · levels get harder as you go
          </p>
        </section>
        {pack === null ? (
          <p class="muted">Couldn’t load this pack. Check your connection and try again.</p>
        ) : (
          <ol class="level-grid">
            {Array.from({ length: meta.levels }, (_, i) => {
              const open = isUnlocked(best, i);
              return (
                <li key={i}>
                  <button
                    class={'level-tile' + (open ? '' : ' locked') + (i === next ? ' next' : '')}
                    disabled={!open || !pack}
                    aria-label={open ? `Level ${i + 1}, ${starsFor(best[i])} stars` : `Level ${i + 1}, locked`}
                    onClick={() => onLevel(i)}
                  >
                    <span class="level-n">{i + 1}</span>
                    {i === inProgress ? (
                      <span class="level-tag">Paused</span>
                    ) : open ? (
                      <StarRow n={starsFor(best[i])} size={13} />
                    ) : (
                      <Lock size={15} />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {next !== undefined && pack && (
          <button class="btn btn-primary btn-xl" onClick={() => onLevel(next)}>
            {next === inProgress ? 'Continue' : 'Play'} level {next + 1} <ArrowRight />
          </button>
        )}
      </main>
    </div>
  );
}
