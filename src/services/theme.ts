/** Theme preference: a fixed look, or 'system' to follow the device (and its auto night switch). */
export type Theme = 'dark' | 'light';
export type ThemePref = Theme | 'system';
const KEY = 'hunch:theme';
const mq = () => globalThis.matchMedia?.('(prefers-color-scheme: light)');

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function getThemePref(): ThemePref {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'system' ? t : 'dark';
  } catch {
    return 'dark';
  }
}

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f3f2ec' : '#0b0c14');
}

export function setTheme(pref: ThemePref) {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignore */
  }
  apply(pref === 'system' ? (mq()?.matches ? 'light' : 'dark') : pref);
}

/** Keeps 'system' in step when the device switches light/dark while the app is open. */
export function watchSystemTheme() {
  mq()?.addEventListener?.('change', (e) => {
    if (getThemePref() === 'system') apply(e.matches ? 'light' : 'dark');
  });
}
