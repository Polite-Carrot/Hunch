import { useEffect, useRef, useState } from 'preact/hooks';
import { reducedMotion } from '../services/motion.ts';

/** Animates a number from its previous value to `target` (ease-out). */
export function useCountUp(target: number, duration = 750, initial = target): number {
  const [shown, setShown] = useState(initial);
  const from = useRef(initial);
  useEffect(() => {
    const start = from.current;
    if (start === target || reducedMotion()) {
      from.current = target;
      setShown(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - t, 3);
      const v = Math.round(start + (target - start) * e);
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return shown;
}
