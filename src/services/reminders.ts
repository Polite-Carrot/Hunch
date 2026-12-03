import { plugins } from './native.ts';
import { kv } from '../data/storage.ts';
import { planReminders, REMINDER_DAYS, REMINDER_ID_BASE } from '../data/reminders.ts';
import type { DateKey } from '../data/date.ts';
import { LAUNCH_DATE } from '../config.ts';

/**
 * Daily 6:30pm reminder, native app only (local notifications, no server).
 * Browsers can't schedule a notification for a time the page isn't open
 * without a push server, so on the web `available()` is false.
 */
const KEY = 'reminders';
export type ReminderPref = 'on' | 'off' | null; // null = not asked yet

const ln = () => plugins().LocalNotifications;
const ALL_IDS = Array.from({ length: REMINDER_DAYS }, (_, i) => ({ id: REMINDER_ID_BASE + i }));

export const available = () => !!ln();
export const getPref = () => kv.get<'on' | 'off'>(KEY);

/** Asks the OS for permission. Returns the resulting preference. */
export async function enable(): Promise<ReminderPref> {
  const n = ln();
  if (!n) return null;
  const { display } = await n.requestPermissions().catch(() => ({ display: 'denied' as const }));
  const pref = display === 'granted' ? 'on' : 'off';
  await kv.set(KEY, pref);
  return pref;
}

export async function disable(): Promise<void> {
  await kv.set(KEY, 'off');
  await ln()?.cancel({ notifications: ALL_IDS }).catch(() => {});
}

/** Rewrites the next two weeks of reminders. Call on launch and after each game. */
export async function syncReminders(today: DateKey, playedToday: boolean, streak: number): Promise<void> {
  const n = ln();
  if (!n || (await getPref()) !== 'on') return;
  const { display } = await n.checkPermissions().catch(() => ({ display: 'denied' as const }));
  if (display !== 'granted') return;
  await n.cancel({ notifications: ALL_IDS }).catch(() => {});
  const notifications = planReminders(today, new Date(), playedToday, streak, LAUNCH_DATE).map(({ id, at, title, body }) => ({
    id,
    title,
    body,
    schedule: { at, allowWhileIdle: true },
  }));
  await n.schedule({ notifications }).catch(() => {});
}
