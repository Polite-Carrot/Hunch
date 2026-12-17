// Ambient background: a few casino chips drifting slowly down the screen,
// tumbling in 3D. Pure CSS transforms (compositor-only), built once after
// first paint so it never competes with the app for load time.
// Hidden for prefers-reduced-motion (see styles.css).

const TONES = ['lime', 'lime', 'grey', 'grey', 'grey', 'red'] as const;
const LAYERS = 5; // stacked discs give the chip a visible edge when it tilts

function rand(seed: number) {
  // small deterministic PRNG so the layout is stable between renders
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export function mountFallingChips() {
  if (document.querySelector('.fall-chips')) return;
  const r = rand(20261217);
  const count = innerWidth < 600 ? 18 : 28;
  const root = document.createElement('div');
  root.className = 'fall-chips';
  root.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const size = 22 + r() * 26; // 22–48px
    const fall = 22 + r() * 16; // 22–38s top to bottom: slow drift
    const spin = 9 + r() * 9; // one full tumble every 9–18s
    const sway = 6 + r() * 5;
    const el = document.createElement('div');
    el.className = `fc fc-${TONES[Math.floor(r() * TONES.length)]}`;
    el.style.cssText =
      `left:${((i + r() * 0.8) / count) * 100}%;` +
      `--s:${size.toFixed(1)}px;--fall:${fall.toFixed(1)}s;--spin:${spin.toFixed(1)}s;--sway:${sway.toFixed(1)}s;` +
      `--d:-${(r() * fall).toFixed(1)}s;--ax:${(r() * 2 - 1).toFixed(2)};--ay:${(0.4 + r()).toFixed(2)};` +
      `--dir:${r() < 0.5 ? 'normal' : 'reverse'};--o:${(0.5 + (size - 22) / 52).toFixed(2)}`;
    let disc = '';
    for (let l = 0; l < LAYERS; l++) disc += `<i style="--z:${l - (LAYERS - 1) / 2}"></i>`;
    el.innerHTML = `<div class="fc-sway"><div class="fc-spin">${disc}</div></div>`;
    root.appendChild(el);
  }
  document.body.prepend(root);
}
