import type { ComponentChildren } from 'preact';
import { Logo, Moon, Sun } from './Icons.tsx';
import { useState } from 'preact/hooks';
import { getTheme, setTheme } from '../services/theme.ts';

export function ThemeToggle() {
  const [t, setT] = useState(getTheme);
  const next = t === 'dark' ? 'light' : 'dark';
  return (
    <button
      class="icon-btn"
      aria-label={`Switch to ${next} mode`}
      onClick={() => {
        setTheme(next);
        setT(next);
      }}
    >
      {t === 'dark' ? <Sun /> : <Moon />}
    </button>
  );
}

export function Header({ left, right }: { left?: ComponentChildren; right?: ComponentChildren }) {
  return (
    <header class="bar">
      <div class="bar-l">
        {left ?? (
          <span class="wordmark">
            <Logo size={26} />
            hunch
          </span>
        )}
      </div>
      <div class="bar-r">{right}</div>
    </header>
  );
}
