import type { Ref } from 'preact';

/**
 * Visual disc count for a chip amount. Grows with the square root so a 100-chip
 * stack and a 1,000-chip stack both read well (100 → 7 discs, 400 → 10 at max 10).
 */
export function discsFor(chips: number, max: number): number {
  if (chips <= 0) return 0;
  return Math.min(max, Math.max(1, Math.round(Math.sqrt(chips) * 0.7)));
}

/**
 * Splits a stack of `total` discs between the player's stack and the pot, so
 * moving the stake visibly moves chips one at a time. All in = every disc.
 */
export function potDiscs(stake: number, chips: number, total: number): number {
  if (stake >= chips) return total;
  return Math.min(Math.max(1, Math.round((stake / chips) * total)), Math.max(1, total - 1));
}

interface Props {
  /** Number of discs to draw. */
  n: number;
  /** Disc capacity: fixes the element height so layout never jumps. */
  max: number;
  class?: string;
  innerRef?: Ref<HTMLSpanElement>;
}

/** A side-on stack of chips — pure CSS discs, no images. */
export function ChipStack({ n, max, class: c = '', innerRef }: Props) {
  return (
    <span class={'stack ' + c} ref={innerRef} style={{ '--max': max }} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} class="disc" style={{ '--i': i }} />
      ))}
    </span>
  );
}
