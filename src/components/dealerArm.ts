/**
 * The dealer's arm: reaches in from the bottom of the screen, gets behind the
 * pot and pushes it onto the chosen answer, then withdraws. Pure SVG + Web
 * Animations (transform only). The arm pivots from a "shoulder" below the
 * screen, so its angle follows the hand naturally as it moves.
 */

// White-gloved hand, shirt cuff with a lime cufflink, dark sleeve.
// Local coordinates: the fingertips sit at (35, 0) and the arm runs down +y.
const ARM_SVG = `<svg width="70" height="1400" viewBox="0 0 70 1400" aria-hidden="true">
  <rect class="arm-sleeve" x="12" y="74" width="46" height="1326" rx="12"/>
  <rect class="arm-cuff" x="9" y="60" width="52" height="24" rx="7"/>
  <circle cx="35" cy="72" r="4" fill="var(--accent)"/>
  <g class="arm-glove">
    <rect x="2" y="34" width="13" height="28" rx="6.5" transform="rotate(-26 8 48)"/>
    <rect x="13" y="2" width="10.5" height="32" rx="5.25"/>
    <rect x="23.5" y="0" width="10.5" height="34" rx="5.25"/>
    <rect x="34" y="1" width="10.5" height="33" rx="5.25"/>
    <rect x="44.5" y="5" width="10.5" height="29" rx="5.25"/>
    <rect x="12" y="20" width="44" height="46" rx="13"/>
  </g>
  <path class="arm-stitch" d="M24 42v14M35 42v16M46 42v14"/>
</svg>`;

const ARM_TIP_X = 35;

interface Pt {
  x: number;
  y: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * @param pot   the pot element in its final place (hidden during the push, shown after)
 * @param from  where the pot starts (the stake panel's pot)
 */
export function pushPot(pot: HTMLElement, from: DOMRect, onGrab?: () => void): Promise<void> {
  const to = pot.getBoundingClientRect();
  const vw = innerWidth;
  const vh = innerHeight;

  const layer = document.createElement('div');
  layer.className = 'arm-layer';
  const ghost = pot.cloneNode(true) as HTMLElement;
  ghost.classList.add('pot-ghost');
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px` });
  const arm = document.createElement('div');
  arm.className = 'arm';
  arm.innerHTML = ARM_SVG;
  layer.append(ghost, arm);
  document.body.appendChild(layer);
  pot.style.visibility = 'hidden';

  const shoulder: Pt = { x: vw * 0.78, y: vh + 320 };
  const grab: Pt = { x: from.left + from.width / 2, y: from.bottom + 3 };
  const land: Pt = { x: to.left + to.width / 2, y: to.bottom + 3 };
  const offscreenStart: Pt = { x: grab.x + 30, y: vh + 90 };
  const offscreenEnd: Pt = { x: land.x + 50, y: vh + 120 };

  const armAt = (h: Pt) => {
    const angle = Math.atan2(-(shoulder.x - h.x), shoulder.y - h.y);
    return `translate(${h.x - ARM_TIP_X}px, ${h.y}px) rotate(${angle}rad)`;
  };
  const scale0 = from.width / to.width || 1;
  // Pot transform relative to its final place, with its bottom-centre riding on the hand.
  const potAt = (h: Pt, t: number) => {
    const s = scale0 + (1 - scale0) * t;
    return `translate(${h.x - land.x}px, ${h.y - land.y}px) scale(${s})`;
  };

  // [start, end, from, to, kind] — sampled so the arm's angle tracks the hand.
  const segments: [number, number, Pt, Pt, 'reach' | 'push' | 'back'][] = [
    [0, 0.3, offscreenStart, grab, 'reach'],
    [0.36, 0.74, grab, land, 'push'],
    [0.8, 1, land, offscreenEnd, 'back'],
  ];
  const armFrames: Keyframe[] = [];
  const potFrames: Keyframe[] = [];
  const STEPS = 8;
  for (const [a, b, p, q, kind] of segments) {
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const h = lerp(p, q, ease(t));
      const offset = a + (b - a) * t;
      armFrames.push({ offset, transform: armAt(h) });
      if (kind === 'push') potFrames.push({ offset, transform: potAt(h, ease(t)) });
      else if (kind === 'reach' && i === 0) potFrames.push({ offset, transform: potAt(grab, 0) });
      else if (kind === 'back' && i === 0) potFrames.push({ offset, transform: 'none' });
    }
  }
  potFrames.push({ offset: 1, transform: 'none' });

  const duration = 1200;
  const armAnim = arm.animate(armFrames, { duration, fill: 'both' });
  const potAnim = ghost.animate(potFrames, { duration, fill: 'both' });
  const grabTimer = setTimeout(() => onGrab?.(), duration * 0.33);

  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(grabTimer);
      layer.remove();
      pot.style.visibility = '';
      resolve();
    };
    potAnim.onfinish = done;
    potAnim.oncancel = done;
    armAnim.oncancel = () => potAnim.cancel();
  });
}

/** Duration of the push, for timing the reveal beat. */
export const PUSH_MS = 1200;

/**
 * After the reveal the dealer settles the bet with the same arm:
 *  - 'rake': reaches over a losing pot and drags it back towards the dealer, off the bottom of the screen.
 *  - 'pay':  gets behind a winning pot and pushes it up into the player's stack (`to`), shrinking it to fit.
 * The source pot is hidden for good (it has been raked or paid). `onLand` fires when
 * a payout reaches the stack, which is when the chip count should tick up.
 */
export function dealerSweep(
  src: HTMLElement,
  mode: 'rake' | 'pay',
  opts: { to?: DOMRect; onGrab?: () => void; onLand?: () => void } = {},
): Promise<void> {
  const r = src.getBoundingClientRect();
  const vw = innerWidth;
  const vh = innerHeight;
  const layer = document.createElement('div');
  layer.className = 'arm-layer';
  const ghost = src.cloneNode(true) as HTMLElement;
  ghost.classList.add('pot-ghost');
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, visibility: 'visible' });
  const arm = document.createElement('div');
  arm.className = 'arm';
  arm.innerHTML = ARM_SVG;
  // Raking, the hand reaches over the chips and hooks them back, so they're drawn in front of the fingers.
  if (mode === 'rake') layer.append(arm, ghost);
  else layer.append(ghost, arm);
  document.body.appendChild(layer);
  src.style.visibility = 'hidden';

  const shoulder: Pt = { x: vw * 0.78, y: vh + 320 };
  const armAt = (h: Pt) => `translate(${h.x - ARM_TIP_X}px, ${h.y}px) rotate(${Math.atan2(-(shoulder.x - h.x), shoulder.y - h.y)}rad)`;
  const cx = r.left + r.width / 2;
  // Raking: fingertips land just above the pot and pull it down; paying: they push from below.
  const grab: Pt = mode === 'rake' ? { x: cx, y: r.top + r.height * 0.3 } : { x: cx, y: r.bottom + 3 };
  const to = opts.to;
  const end: Pt =
    mode === 'rake' || !to ? { x: Math.min(vw - 20, cx + 120), y: vh + 140 } : { x: to.left + to.width / 2, y: to.bottom + 3 };
  const startOff: Pt = { x: grab.x + 40, y: vh + 90 };
  const exitOff: Pt = { x: end.x + 40, y: vh + 120 };
  const scaleEnd = mode === 'pay' && to ? Math.min(1, to.width / r.width) : 0.9;
  const potAt = (h: Pt, t: number) => `translate(${h.x - grab.x}px, ${h.y - grab.y}px) scale(${1 + (scaleEnd - 1) * t})`;

  const segments: [number, number, Pt, Pt, 'reach' | 'move' | 'back'][] =
    mode === 'rake'
      ? [
          [0, 0.4, startOff, grab, 'reach'],
          [0.46, 1, grab, end, 'move'],
        ]
      : [
          [0, 0.3, startOff, grab, 'reach'],
          [0.36, 0.76, grab, end, 'move'],
          [0.82, 1, end, exitOff, 'back'],
        ];
  const armFrames: Keyframe[] = [];
  const potFrames: Keyframe[] = [];
  const STEPS = 8;
  for (const [a, b, p, q, kind] of segments) {
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const h = lerp(p, q, ease(t));
      const offset = a + (b - a) * t;
      armFrames.push({ offset, transform: armAt(h) });
      if (kind === 'move') potFrames.push({ offset, transform: potAt(h, ease(t)), opacity: 1 });
      else if (kind === 'reach' && i === 0) potFrames.push({ offset, transform: 'none', opacity: 1 });
    }
  }
  // A payout melts into the stack once it arrives.
  if (mode === 'pay') potFrames.push({ offset: 0.84, transform: potAt(end, 1), opacity: 0 }, { offset: 1, transform: potAt(end, 1), opacity: 0 });

  const duration = mode === 'rake' ? 950 : 1150;
  const armAnim = arm.animate(armFrames, { duration, fill: 'both' });
  const potAnim = ghost.animate(potFrames, { duration, fill: 'both' });
  const timers = [
    setTimeout(() => opts.onGrab?.(), duration * (mode === 'rake' ? 0.44 : 0.34)),
    setTimeout(() => opts.onLand?.(), duration * 0.78),
  ];
  return new Promise((resolve) => {
    const done = () => {
      timers.forEach(clearTimeout);
      layer.remove();
      resolve();
    };
    armAnim.onfinish = done;
    armAnim.oncancel = () => {
      potAnim.cancel();
      done();
    };
  });
}
