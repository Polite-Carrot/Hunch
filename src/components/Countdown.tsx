import { useEffect, useState } from 'preact/hooks';
import { formatCountdown, msUntilMidnight } from '../data/date.ts';

/** Time until the next puzzle (local midnight). Calls onZero when the day rolls over. */
export function Countdown({ onZero }: { onZero?: () => void }) {
  const [ms, setMs] = useState(msUntilMidnight);
  useEffect(() => {
    const id = setInterval(() => {
      const left = msUntilMidnight();
      setMs(left);
      if (left < 1000) onZero?.();
    }, 1000);
    return () => clearInterval(id);
  }, [onZero]);
  return (
    <span class="countdown" role="timer" aria-label={`Next puzzle in ${formatCountdown(ms)}`}>
      {formatCountdown(ms)}
    </span>
  );
}
