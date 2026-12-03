import { addDays, fromKey, puzzleNumber, type DateKey } from './date.ts';

/** Daily reminder time, player's local clock. */
export const REMINDER_HOUR = 18;
export const REMINDER_MINUTE = 30;
export const REMINDER_LABEL = '6:30pm';
/** How many days ahead to keep scheduled, so lapsed players still get nudged for two weeks. */
export const REMINDER_DAYS = 14;
/** Notification ids 7100..7113 belong to the daily reminder. */
export const REMINDER_ID_BASE = 7100;

export interface PlannedReminder {
  id: number;
  at: Date;
  title: string;
  body: string;
}

/**
 * One-off notifications for the coming days at 6:30pm. Today is skipped once
 * it's been played (or 6:30pm has passed), so nobody gets nagged after playing.
 * `streak` is computeStats().currentStreak: it counts today if played, else up to yesterday.
 */
export function planReminders(
  today: DateKey,
  now: Date,
  playedToday: boolean,
  streak: number,
  launch: DateKey,
): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (let i = 0; i < REMINDER_DAYS; i++) {
    const day = addDays(today, i);
    const at = fromKey(day);
    at.setHours(REMINDER_HOUR, REMINDER_MINUTE, 0, 0);
    if (i === 0 && (playedToday || at <= now)) continue;
    const n = puzzleNumber(day, launch);
    // The streak is only on the line for the next unplayed day.
    const next = playedToday ? i === 1 : i === 0;
    out.push({
      id: REMINDER_ID_BASE + i,
      at,
      title: `Hunch #${n} is waiting`,
      body:
        next && streak >= 2
          ? `Don’t lose your ${streak}-day streak. Eight questions, about four minutes.`
          : 'Eight new questions. How sure are you?',
    });
  }
  return out;
}
