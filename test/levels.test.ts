import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUnlocked, packStars, starsFor } from '../src/game/levels.ts';

test('stars: bust 0, finish 1, 200+ 2, 400+ 3', () => {
  assert.deepEqual([null, 0, 1, 99, 199, 200, 399, 400, 5000].map(starsFor), [0, 0, 1, 1, 1, 2, 2, 3, 3]);
});

test('each level opens once the one before has a star', () => {
  assert.equal(isUnlocked([], 0), true);
  assert.equal(isUnlocked([], 1), false);
  assert.equal(isUnlocked([0], 1), false); // bust
  assert.equal(isUnlocked([150, null], 1), true);
  assert.equal(isUnlocked([150, null], 2), false);
  assert.equal(packStars([150, 450, 0, null]), 4);
});
