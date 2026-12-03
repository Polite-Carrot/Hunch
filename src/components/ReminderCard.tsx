import { useEffect, useState } from 'preact/hooks';
import { available, disable, enable, getPref, type ReminderPref } from '../services/reminders.ts';
import { REMINDER_LABEL } from '../data/reminders.ts';
import { Bell } from './Icons.tsx';

interface Props {
  /** Reschedule after the player turns reminders on. */
  onEnabled(): void;
  onToast(msg: string): void;
}

/** Opt-in for the daily reminder. Native app only; asked after a game, never on first launch. */
export function ReminderCard({ onEnabled, onToast }: Props) {
  const [pref, setPref] = useState<ReminderPref | undefined>(undefined);
  useEffect(() => {
    if (available()) getPref().then(setPref);
  }, []);
  if (pref === undefined) return null;

  const turnOn = async () => {
    const p = await enable();
    setPref(p);
    if (p === 'on') {
      onEnabled();
      onToast(`Reminder set for ${REMINDER_LABEL}`);
    } else onToast('Notifications are off for Hunch in Settings');
  };
  const turnOff = async () => {
    await disable();
    setPref('off');
  };

  if (pref === null)
    return (
      <section class="card remind">
        <div class="remind-head">
          <span class="remind-ico">
            <Bell size={20} />
          </span>
          <div>
            <h3 class="remind-title">Daily reminder?</h3>
            <p class="muted small">A nudge at {REMINDER_LABEL} on days you haven’t played. Nothing else, ever.</p>
          </div>
        </div>
        <div class="remind-actions">
          <button class="btn btn-soft" onClick={turnOn}>
            Remind me
          </button>
          <button class="link" onClick={turnOff}>
            No thanks
          </button>
        </div>
      </section>
    );

  return (
    <p class="muted small remind-line">
      <Bell size={14} /> Daily reminder {pref === 'on' ? `on · ${REMINDER_LABEL}` : 'off'} ·{' '}
      <button class="link inline" onClick={pref === 'on' ? turnOff : turnOn}>
        Turn {pref === 'on' ? 'off' : 'on'}
      </button>
    </p>
  );
}
