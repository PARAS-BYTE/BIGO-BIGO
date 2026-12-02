import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAudioRms,
  computeSwipeProgress,
  getBirthdayWish,
  getCandleLightIntensity,
  getCandlePositions,
  getDistributionPlatePositions,
  isBlowDetected,
  isSwipeCutComplete,
  setBirthdayWish,
  validateWishInput,
} from './cakeLogic';

test('wish validation and in-memory JS storage work without localStorage', () => {
  const empty = validateWishInput('   ');
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const ok = validateWishInput('  More road trips and crispy fries!  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.value, 'More road trips and crispy fries!');

  setBirthdayWish(ok.value);
  assert.equal(getBirthdayWish(), 'More road trips and crispy fries!');
});

test('computeAudioRms and isBlowDetected detect silence vs strong blow', () => {
  const silence = new Uint8Array(64).fill(128);
  assert.equal(computeAudioRms(silence), 0);
  assert.equal(isBlowDetected(computeAudioRms(silence)), false);

  const loudBlow = new Uint8Array(64);
  for (let i = 0; i < loudBlow.length; i++) {
    loudBlow[i] = i % 2 === 0 ? 180 : 76; // +/- 52/128 ~= 0.406 RMS
  }
  const rms = computeAudioRms(loudBlow);
  assert.ok(rms > 0.35);
  assert.equal(isBlowDetected(rms), true);
});

test('getCandleLightIntensity scales cleanly and reaches zero when all candles are out', () => {
  const full = getCandleLightIntensity(5, 5, 0);
  const partial = getCandleLightIntensity(2, 5, 0);
  const none = getCandleLightIntensity(0, 5, 0.3);

  assert.ok(full > partial);
  assert.ok(partial > 0);
  assert.equal(none, 0);
});

test('getCandlePositions places 5 candles symmetrically on top of the cake', () => {
  const slots = getCandlePositions(5, 0.72, 2.1);
  assert.equal(slots.length, 5);
  for (const s of slots) {
    assert.equal(s.y, 2.1);
    const dist = Math.hypot(s.x, s.z);
    assert.ok(Math.abs(dist - 0.72) < 0.001);
  }
});

test('swipe progress clamps to [0, 1] and detects cut completion cleanly', () => {
  assert.equal(computeSwipeProgress(50, 100, 200), 0);
  assert.equal(computeSwipeProgress(200, 100, 200), 0.5);
  assert.equal(computeSwipeProgress(350, 100, 200), 1);
  assert.equal(isSwipeCutComplete(0.5), false);
  assert.equal(isSwipeCutComplete(0.8), true);
});

test('getDistributionPlatePositions places all friends around table and biggest golden hero plate in front', () => {
  const names = ['Sam', 'Jordan', 'Priya', 'Maya', 'Chris', 'Taylor'];
  const plates = getDistributionPlatePositions(names, 'Alex', 2.55, 2.45);
  assert.equal(plates.length, 7);

  const hero = plates.find((p) => p.isHero);
  assert.ok(hero);
  assert.equal(hero.label, 'Yours, Alex');
  assert.equal(hero.x, 0);
  assert.equal(hero.z, 2.45);

  const friends = plates.filter((p) => !p.isHero);
  assert.equal(friends.length, 6);
  for (const f of friends) {
    assert.ok(hero.scale > f.scale, 'Hero slice must be larger than friend slices');
    const dist = Math.hypot(f.x, f.z);
    assert.ok(Math.abs(dist - 2.55) < 0.01);
  }
});
