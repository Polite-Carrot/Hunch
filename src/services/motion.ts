const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const reducedMotion = () => !!mq?.matches;

/** Web Animations API wrapper that no-ops under reduced motion. */
export function animate(el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation | null {
  if (!el || reducedMotion() || !el.animate) return null;
  return el.animate(frames, opts);
}

export const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)';
export const EASE_SPRING = 'cubic-bezier(.34,1.56,.64,1)';
