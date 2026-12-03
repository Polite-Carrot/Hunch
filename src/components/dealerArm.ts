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
