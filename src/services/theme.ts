export type Theme = 'dark' | 'light';
const KEY = 'hunch:theme';

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f3f2ec' : '#0b0c14');
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* ignore */
  }
}
