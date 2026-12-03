import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, type ResultRecord } from '../src/data/history.ts';
import { daysBetween, puzzleNumber } from '../src/data/date.ts';

const rec = (date: string, chips: number, bust = false): ResultRecord => ({ date, number: 0, mode: 'classic', chips, bust, turns: [] });

test('streaks count consecutive days and survive until a day is missed', () => {
  const r = [rec('2026-12-01', 150), rec('2026-12-02', 0, true), rec('2026-12-03', 400), rec('2026-12-05', 90)];
  assert.equal(computeStats(r, '2026-12-05').currentStreak, 1);
  assert.equal(computeStats(r, '2026-12-06').currentStreak, 1); // today not yet played
  assert.equal(computeStats(r, '2026-12-07').currentStreak, 0);
  assert.equal(computeStats(r, '2026-12-05').maxStreak, 3);
});

test('win %, best and distribution', () => {
  const s = computeStats([rec('2026-12-01', 150), rec('2026-12-02', 0, true), rec('2026-12-03', 1200), rec('2026-12-04', 100)], '2026-12-04');
  assert.equal(s.played, 4);
  assert.equal(s.winPct, 50);
  assert.equal(s.best, 1200);
  assert.deepEqual(s.distribution, [1, 0, 2, 0, 0, 1, 0]);
});

test('date maths is DST-safe', () => {
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2); // UK clocks go forward 29 March
  assert.equal(puzzleNumber('2026-12-03', '2026-12-03'), 1);
  assert.equal(puzzleNumber('2027-01-01', '2026-12-03'), 30);
});
