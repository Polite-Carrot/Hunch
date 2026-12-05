import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Per-question countdown. The start time is kept in localStorage, so leaving the app
 * (or reloading) doesn't reset the clock: a resumed question gets what's left, but
 * never less than RESUME_FLOOR seconds, so coming back isn't an instant loss.
 */
const PREFIX = 'hunch:timer:';
const RESUME_FLOOR = 5;
const CIRC = 2 * Math.PI * 15.5;

const store = {
  get: (k: string) => {
    try {
      return Number(localStorage.getItem(PREFIX + k)) || null;
    } catch {
      return null;
    }
  },
  set: (k: string, v: number) => {
    try {
      localStorage.setItem(PREFIX + k, String(v));
    } catch {
      /* private mode: the clock just restarts on reload */
    }
  },
};

/** Forget every saved clock (e.g. when a level is restarted from scratch). */
export function clearTimers(prefix = '') {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX + prefix)) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

/**
 * @param key  unique per game + question while the clock should run; null stops it
 * @returns seconds left (whole) and a ref for the ring's progress circle
 */
export function useQuestionTimer(key: string | null, seconds: number, onExpire: () => void) {
  const [left, setLeft] = useState(seconds);
  const ring = useRef<SVGCircleElement>(null);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    if (!key || seconds <= 0) return;
    const now = Date.now();
    const saved = store.get(key);
    const remaining = saved ? Math.max(RESUME_FLOOR, seconds - (now - saved) / 1000) : seconds;
    clearTimers(key.split(':')[0] + ':'); // one clock per mode: drop stale ones, then save this one's effective start
    store.set(key, now - (seconds - remaining) * 1000);
    const deadline = now + remaining * 1000;
    setLeft(Math.ceil(remaining));
    const anim = ring.current?.animate(
      [{ strokeDashoffset: `${CIRC * (1 - remaining / seconds)}` }, { strokeDashoffset: `${CIRC}` }],
      { duration: remaining * 1000, easing: 'linear', fill: 'forwards' },
    );
    let fired = false;
    const id = setInterval(() => {
      const s = (deadline - Date.now()) / 1000;
      setLeft(Math.max(0, Math.ceil(s)));
      if (s <= 0 && !fired) {
        fired = true;
        clearInterval(id);
        expire.current();
      }
    }, 200);
    return () => {
      clearInterval(id);
      anim?.cancel();
    };
  }, [key]);

  return { left, ring, circumference: CIRC };
}
