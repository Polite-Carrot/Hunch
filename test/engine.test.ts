import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clampStake, lockIn, minStake, newGame, quickStake, secondsLeft, splitStake, tileFor, timeOut } from '../src/game/engine.ts';
import { CLASSIC } from '../src/game/rules.ts';
import { shareText } from '../src/game/share.ts';
import type { Puzzle } from '../src/game/types.ts';

const puzzle: Puzzle = JSON.parse(readFileSync('public/puzzles/2026-12-03.json', 'utf8'));
const right = (i: number) => puzzle.questions[i].correctIndex;
const wrong = (i: number) => (right(i) + 1) % 4;

test('correct answer pays stake × odds, wrong loses stake', () => {
  let s = newGame(puzzle, CLASSIC);
  s = lockIn(s, puzzle, CLASSIC, right(0), 40); // evens
  assert.equal(s.chips, 140);
  s = lockIn(s, puzzle, CLASSIC, wrong(1), 40);
  assert.equal(s.chips, 100);
  s = lockIn(s, puzzle, CLASSIC, right(2), 50); // 2/1
  assert.equal(s.chips, 200);
  assert.equal(s.status, 'playing');
});

test('stakes clamp to [min, stack]; below the minimum you must go all in', () => {
  assert.equal(clampStake(3, 100, CLASSIC), 10);
  assert.equal(clampStake(500, 100, CLASSIC), 100);
  assert.equal(minStake(6, CLASSIC), 6);
  assert.equal(quickStake(0.25, 100, CLASSIC), 25);
  assert.equal(quickStake(0.25, 30, CLASSIC), 10);
  assert.equal(quickStake(1, 73, CLASSIC), 73);
});

test('busting ends the game early', () => {
  let s = newGame(puzzle, CLASSIC);
  s = lockIn(s, puzzle, CLASSIC, wrong(0), 100);
  assert.equal(s.status, 'bust');
  assert.equal(s.chips, 0);
  assert.throws(() => lockIn(s, puzzle, CLASSIC, 0, 10));
  assert.equal(shareText({ ...s, bust: true }, CLASSIC, 'hunch.game'), 'Hunch #1 💀 Bust on Q1\n💀\nThink you can do better? 👉 hunch.game');
});

test('finishing all five questions', () => {
  let s = newGame(puzzle, CLASSIC);
  for (let i = 0; i < 5; i++) s = lockIn(s, puzzle, CLASSIC, right(i), 10);
  assert.equal(s.status, 'done');
  assert.equal(s.chips, 100 + 10 + 10 + 20 + 20 + 30);
});

test('emoji tiles', () => {
  const t = (correct: boolean, stake: number, before: number) =>
    tileFor({ pick: 0, correct, stake, before, after: correct ? before + stake : before - stake }, CLASSIC);
  assert.equal(t(true, 10, 100), 'safe');
  assert.equal(t(true, 30, 100), 'win');
  assert.equal(t(true, 50, 100), 'bigwin');
  assert.equal(t(true, 10, 10), 'bigwin'); // forced all in isn't "safe"
  assert.equal(t(false, 10, 100), 'loss');
  assert.equal(t(false, 60, 100), 'bigloss');
});

test('share card format', () => {
  let s = newGame(puzzle, CLASSIC);
  const plays: [boolean, number][] = [[true, 25], [true, 70], [false, 10], [true, 10], [true, 40]];
  plays.forEach(([ok, stake], i) => (s = lockIn(s, puzzle, CLASSIC, ok ? right(i) : wrong(i), stake)));
  assert.equal(shareText({ ...s, bust: false }, CLASSIC, 'hunch.game'), `Hunch #1 🎯 ${s.chips} chips\n🟢🔥🔴🟡🟢\nThink you can beat me? 👉 hunch.game`);
});

test('hedging splits the stake: right portion pays at the odds, the other is lost', () => {
  const q = puzzle.questions[2]; // 2/1
  let s = newGame(puzzle, CLASSIC);
  s = lockIn(s, puzzle, CLASSIC, right(0), 10);
  s = lockIn(s, puzzle, CLASSIC, right(1), 10); // 120
  const main = lockIn(s, puzzle, CLASSIC, q.correctIndex, 100, { pick: wrong(2), share: 0.1 });
  assert.deepEqual(main.turns[2].hedge, { pick: wrong(2), stake: 10 });
  assert.equal(main.chips, 120 + 90 * 2 - 10);
  const saved = lockIn(s, puzzle, CLASSIC, wrong(2), 100, { pick: q.correctIndex, share: 0.1 });
  assert.equal(saved.chips, 120 + 10 * 2 - 90);
  assert.equal(saved.turns[2].correct, true);
  assert.equal(tileFor(saved.turns[2], CLASSIC), 'bigloss'); // net loss on a big bet
  const neither = lockIn(s, puzzle, CLASSIC, wrong(2), 100, { pick: (right(2) + 2) % 4, share: 0.5 });
  assert.equal(neither.chips, 20);
});

test('hedge share is clamped and each side keeps at least one chip', () => {
  assert.deepEqual(splitStake(10, 0.1), { main: 9, hedge: 1 });
  assert.deepEqual(splitStake(10, 0.5), { main: 5, hedge: 5 });
  assert.deepEqual(splitStake(1, 0.5), { main: 1, hedge: 0 });
  let s = newGame(puzzle, CLASSIC);
  s = lockIn(s, puzzle, CLASSIC, right(0), 100, { pick: wrong(0), share: 0.9 }); // clamped to 50%
  assert.equal(s.turns[0].hedge?.stake, 50);
  assert.equal(s.chips, 100);
  assert.equal(tileFor(s.turns[0], CLASSIC), 'safe'); // break-even hedge shows 🟡
});

test('running out of time with no answer forfeits the minimum stake', () => {
  let s = newGame(puzzle, CLASSIC);
  s = timeOut(s, puzzle, CLASSIC);
  assert.equal(s.chips, 90);
  assert.deepEqual([s.turns[0].pick, s.turns[0].timedOut, s.turns[0].correct], [-1, true, false]);
  assert.equal(tileFor(s.turns[0], CLASSIC), 'loss');
  // With fewer chips than the minimum, the clock can bust you.
  s = { ...s, chips: 6 };
  assert.equal(timeOut(s, puzzle, CLASSIC).status, 'bust');
});

test('the clock keeps running while you are away, but a resumed question gets at least 5s', () => {
  const t0 = 1_000_000;
  assert.equal(secondsLeft(t0, t0 + 4000, CLASSIC), CLASSIC.seconds - 4);
  assert.equal(secondsLeft(t0, t0 + (CLASSIC.seconds + 5) * 1000, CLASSIC), 0);
  assert.equal(secondsLeft(t0, t0 + 120000, CLASSIC, true), 5);
  assert.equal(secondsLeft(t0, t0 + 2000, CLASSIC, true), CLASSIC.seconds - 2);
});
