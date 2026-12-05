/**
 * Casino sounds made with oscillators and filtered noise, so nothing is downloaded
 * (the approach is borrowed from Endless Puzzle's sound.js).
 *
 * The AudioContext is only held open while something is sounding: a running context
 * keeps the output stream open, which hums on some hardware. It's suspended after a
 * quiet spell and never created while sound is off. On iOS the "ambient" audio session
 * means the ring/silent switch is respected.
 */
const KEY = 'hunch:sound';
let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
})();
let ctx: AudioContext | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let noise: AudioBuffer | null = null;

export const soundOn = () => enabled;
export function setSound(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* private mode */
  }
  if (!on) void ctx?.suspend();
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  clearTimeout(idle);
  idle = setTimeout(() => void ctx?.suspend(), 2500);
  return ctx;
}

/** [frequency, start s, length s, volume] */
function tones(notes: [number, number, number, number][], type: OscillatorType = 'sine') {
  const a = ac();
  if (!a) return;
  const now = a.currentTime;
  for (const [f, at, len, vol] of notes) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, now + at);
    g.gain.setValueAtTime(0.0001, now + at);
    g.gain.exponentialRampToValueAtTime(vol, now + at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
    o.connect(g).connect(a.destination);
    o.start(now + at);
    o.stop(now + at + len + 0.02);
  }
}

/** A burst of band-passed noise; `sweep` slides the band down (a rake across felt). */
function hiss(at: number, len: number, freq: number, vol: number, sweep = 1) {
  const a = ac();
  if (!a) return;
  if (!noise) {
    noise = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const now = a.currentTime + at;
  const src = a.createBufferSource();
  src.buffer = noise;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(freq, now);
  bp.frequency.exponentialRampToValueAtTime(freq * sweep, now + len);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  src.connect(bp).connect(g).connect(a.destination);
  src.start(now);
  src.stop(now + len + 0.02);
}

/** One clay chip on another: two inharmonic pings and a tick of noise. */
function clink(at = 0, vol = 0.08) {
  const f = 2900 + Math.random() * 500;
  tones(
    [
      [f, at, 0.07, vol],
      [f * 1.47, at, 0.05, vol * 0.6],
    ],
    'sine',
  );
  hiss(at, 0.025, 5000, vol * 0.8);
}

/** The clock's last five seconds. */
export const tick = () => tones([[1250, 0, 0.04, 0.045]], 'square');
/** Answer picked. */
export const tap = () => tones([[700, 0, 0.05, 0.05]], 'triangle');
/** A chip moves between stack and pot (stake slider). */
export const chip = () => clink(0, 0.05);
/** A stack set down: several chips settling. */
export function clatter(n = 4, at = 0) {
  for (let i = 0; i < n; i++) clink(at + i * 0.035 + Math.random() * 0.015, 0.07 - i * 0.008);
}
/** The dealer's arm slides chips across the felt. */
export const slide = (len = 0.35) => hiss(0, len, 1800, 0.05, 0.5);
/** Winnings land in your stack: ka-ching. */
export function win(big = false) {
  clatter(big ? 7 : 5);
  tones(
    [
      [1568, 0.12, 0.25, 0.09],
      [2093, 0.2, big ? 0.6 : 0.4, 0.08],
      ...(big ? ([[2637, 0.3, 0.6, 0.06]] as [number, number, number, number][]) : []),
    ],
    'triangle',
  );
}
/** Wrong answer. */
export const lose = () =>
  tones(
    [
      [262, 0, 0.16, 0.07],
      [196, 0.12, 0.28, 0.07],
    ],
    'triangle',
  );
/** Out of chips. */
export const bust = () =>
  tones(
    [
      [392, 0, 0.12, 0.08],
      [311, 0.11, 0.12, 0.08],
      [247, 0.22, 0.4, 0.08],
    ],
    'triangle',
  );
/** Stars on a level, rising. */
export const star = (i: number) => tones([[[784, 988, 1319][i] ?? 1319, 0, 0.3, 0.08]], 'triangle');
