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

import { challengeUrl, parseChallenge } from '../src/game/challenge.ts';

test('challenge links round-trip and reject junk', () => {
  const c = { pack: 'maths', level: 3, score: 920 };
  const url = challengeUrl('https://x.test/Hunch/', c);
  assert.equal(url, 'https://x.test/Hunch/?c=maths.4.920');
  assert.deepEqual(parseChallenge(new URL(url).search), c);
  for (const bad of ['', '?c=', '?c=maths.0.10', '?c=Maths.1.10', '?c=maths.1', '?c=<x>.1.1']) assert.equal(parseChallenge(bad), null);
});
