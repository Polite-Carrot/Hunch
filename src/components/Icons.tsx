import type { JSX } from 'preact';

type P = { size?: number; class?: string };

const svg = (children: JSX.Element | JSX.Element[], { size = 22, class: c }: P, fill = false) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    class={c}
    fill={fill ? 'currentColor' : 'none'}
    stroke={fill ? 'none' : 'currentColor'}
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ArrowRight = (p: P) => svg(<path d="M5 12h14M13 6l6 6-6 6" />, p);
export const Close = (p: P) => svg(<path d="M6 6l12 12M18 6L6 18" />, p);
export const Check = (p: P) => svg(<path d="M5 12.5l4.5 4.5L19 7" />, p);
export const Share = (p: P) => svg(<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" />, p);
export const Help = (p: P) =>
  svg([<circle cx="12" cy="12" r="9" />, <path d="M9.6 9.2a2.5 2.5 0 014.9.6c0 1.6-2.5 2.1-2.5 3.7M12 17h.01" />], p);
export const Sun = (p: P) =>
  svg(
    [
      <circle cx="12" cy="12" r="4" />,
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />,
    ],
    p,
  );
export const Bell = (p: P) => svg(<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 004 0" />, p);
export const Moon = (p: P) => svg(<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />, p);
export const Flame = (p: P) =>
  svg(
    <path d="M12 22c4 0 7-2.7 7-6.8 0-3.2-2-5.6-3.6-7.2-.4 1.9-1.4 3-2.4 3.3C13.6 8 12.6 4.6 9.5 2c.3 3.2-1.5 5.3-3 7.1C5.2 10.6 5 12.4 5 15.2 5 19.3 8 22 12 22z" />,
    p,
    true,
  );
/** The chip: a clean ring token — deliberately not a casino chip. */
export const Chip = (p: P) =>
  svg([<circle cx="12" cy="12" r="8.5" stroke-width="3" />, <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />], p);

export const Logo = ({ size = 30 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="var(--accent)" />
    <circle cx="16" cy="16" r="8.5" fill="none" stroke="var(--accent-ink)" stroke-width="3.4" />
    <circle cx="19.2" cy="12.8" r="3" fill="var(--accent-ink)" />
  </svg>
);
