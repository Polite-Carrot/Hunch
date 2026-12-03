import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planReminders, REMINDER_DAYS, REMINDER_ID_BASE } from '../src/data/reminders.ts';

const at = (h: number, m = 0) => new Date(2026, 11, 10, h, m);

test('schedules today at 6:30pm when not yet played', () => {
  const p = planReminders('2026-12-10', at(9), false, 0, '2026-12-03');
  assert.equal(p.length, REMINDER_DAYS);
  assert.equal(p[0].id, REMINDER_ID_BASE);
  assert.deepEqual([p[0].at.getDate(), p[0].at.getHours(), p[0].at.getMinutes()], [10, 18, 30]);
  assert.equal(p[0].title, 'Hunch #8 is waiting');
});

test('skips today once played or after 6:30pm', () => {
  assert.equal(planReminders('2026-12-10', at(9), true, 1, '2026-12-03')[0].at.getDate(), 11);
  assert.equal(planReminders('2026-12-10', at(18, 31), false, 0, '2026-12-03')[0].at.getDate(), 11);
});

test('mentions the streak only on the next day that can break it', () => {
  const notPlayed = planReminders('2026-12-10', at(9), false, 4, '2026-12-03');
  assert.match(notPlayed[0].body, /4-day streak/);
  assert.doesNotMatch(notPlayed[1].body, /streak/);
  const played = planReminders('2026-12-10', at(9), true, 5, '2026-12-03');
  assert.match(played[0].body, /5-day streak/);
  assert.equal(played[0].at.getDate(), 11);
  assert.doesNotMatch(planReminders('2026-12-10', at(9), false, 1, '2026-12-03')[0].body, /streak/);
});
