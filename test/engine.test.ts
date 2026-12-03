import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clampStake, lockIn, minStake, newGame, quickStake, tileFor } from '../src/game/engine.ts';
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
  const t = (correct: boolean, stake: number, before: number) => tileFor({ pick: 0, correct, stake, before, after: 0 }, CLASSIC);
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
