import { useEffect, useRef } from 'preact/hooks';
import { animate } from '../services/motion.ts';

/** A small celebratory burst — transform/opacity only, ~0.9s, removed after. */
export function Burst() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const n = 18;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'burst-p' + (i % 3 === 0 ? ' alt' : '');
      host.appendChild(p);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const d = 70 + Math.random() * 70;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const r = Math.random() * 360;
      animate(
        p,
        [
          { transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(1) rotate(${r}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y * 1.15 + 24}px)) scale(.6) rotate(${r}deg)`, opacity: 0 },
        ],
        { duration: 900, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'forwards' },
      );
    }
    const t = setTimeout(() => (host.textContent = ''), 1000);
    return () => clearTimeout(t);
  }, []);
  return <div class="burst" ref={ref} aria-hidden="true" />;
}
