import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../config';
import {
  DEFAULT_GARDEN_WISH,
  advanceMoonTapCount,
  gardenGroundHeight,
  getGardenFlowerPositions,
  resolveDisplayWish,
  shouldRevealFinalButton,
} from './gardenLogic';

test('CONFIG includes a non-empty secretMessage for the moon easter egg', () => {
  assert.equal(typeof CONFIG.secretMessage, 'string');
  assert.ok(CONFIG.secretMessage.trim().length > 10);
  assert.equal(CONFIG.reasons.length, 6);
});

test('resolveDisplayWish returns typed wish or warm default when empty', () => {
  assert.equal(resolveDisplayWish('  Win trivia night  '), 'Win trivia night');
  assert.equal(resolveDisplayWish('   '), DEFAULT_GARDEN_WISH);
  assert.equal(resolveDisplayWish(''), DEFAULT_GARDEN_WISH);
});

test('advanceMoonTapCount unlocks strictly on the 5th tap', () => {
  let taps = 0;
  for (let i = 1; i <= 4; i++) {
    const res = advanceMoonTapCount(taps, 5);
    assert.equal(res.nextCount, i);
    assert.equal(res.unlocked, false);
    taps = res.nextCount;
  }
  const fifth = advanceMoonTapCount(taps, 5);
  assert.equal(fifth.nextCount, 5);
  assert.equal(fifth.unlocked, true);
});

test('shouldRevealFinalButton triggers at >= 4 opened flowers OR >= 25 seconds', () => {
  assert.equal(shouldRevealFinalButton(0, 0), false);
  assert.equal(shouldRevealFinalButton(3, 24.9), false);
  assert.equal(shouldRevealFinalButton(4, 3), true);
  assert.equal(shouldRevealFinalButton(0, 25), true);
  assert.equal(shouldRevealFinalButton(2, 30), true);
});

test('getGardenFlowerPositions returns 7 grounded, well-spaced flowers matching hill height', () => {
  const mobileFlowers = getGardenFlowerPositions(7, true);
  const desktopFlowers = getGardenFlowerPositions(7, false);

  assert.equal(mobileFlowers.length, 7);
  assert.equal(desktopFlowers.length, 7);

  for (const f of mobileFlowers) {
    assert.equal(f.y, gardenGroundHeight(f.x, f.z));
    assert.ok(f.stemHeight > 0.8);
  }

  // Ensure mobile flowers stay narrower horizontally than desktop flowers
  const maxMobileX = Math.max(...mobileFlowers.map((f) => Math.abs(f.x)));
  const maxDesktopX = Math.max(...desktopFlowers.map((f) => Math.abs(f.x)));
  assert.ok(maxMobileX < maxDesktopX);
});
