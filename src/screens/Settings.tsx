import { useState } from 'preact/hooks';
import { Header } from '../components/Header.tsx';
import { ArrowLeft } from '../components/Icons.tsx';
import { getThemePref, setTheme, type ThemePref } from '../services/theme.ts';
import { setSound, soundOn } from '../services/sound.ts';
import { canVibrate, hapticsOn, impact, setHaptics } from '../services/haptics.ts';

const THEMES: [ThemePref, string][] = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'Auto'],
];

function Switch({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange(v: boolean): void }) {
  return (
    <button class="set-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span class="set-text">
        <b>{label}</b>
        <span>{hint}</span>
      </span>
      <span class={'switch' + (on ? ' on' : '')} aria-hidden="true" />
    </button>
  );
}

export function Settings({ onBack, onHowTo }: { onBack(): void; onHowTo(): void }) {
  const [theme, setT] = useState(getThemePref);
  const [sound, setS] = useState(soundOn);
  const [haptics, setH] = useState(hapticsOn);

  return (
    <div class="screen settings">
      <Header
        left={
          <button class="icon-btn" aria-label="Back to home" onClick={onBack}>
            <ArrowLeft />
          </button>
        }
      />
      <main class="settings-main">
        <h1 class="page-title">Settings</h1>

        <section class="card">
          <h3 class="section-title">Appearance</h3>
          <div class="seg" role="radiogroup" aria-label="Theme">
            {THEMES.map(([v, label]) => (
              <button
                key={v}
                role="radio"
                aria-checked={theme === v}
                class={theme === v ? 'on' : ''}
                onClick={() => {
                  setTheme(v);
                  setT(v);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p class="muted small set-note">Auto matches your device, including its night-time switch.</p>
        </section>

        <section class="card">
          <h3 class="section-title">Sound &amp; feel</h3>
          <Switch
            on={sound}
            label="Sound"
            hint="Chips, wins and the clock"
            onChange={(v) => {
              setSound(v);
              setS(v);
            }}
          />
          {canVibrate() && (
            <Switch
              on={haptics}
              label="Vibration"
              hint="A buzz when you stake, win or lose"
              onChange={(v) => {
                setHaptics(v);
                setH(v);
                if (v) impact();
              }}
            />
          )}
        </section>

        <button class="link set-link" onClick={onHowTo}>
          How to play
        </button>
      </main>
    </div>
  );
}
