import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../config.ts';
import {
  buildWishBackTemplate,
  formatFinalLetterBody,
  getClotheslineSlots,
  getFriendshipCounter,
  splitHeadingIntoWordLetters,
} from './memoryLogic.ts';

test('getFriendshipCounter computes live days, hours, minutes, and seconds accurately', () => {
  // 2020-01-01 00:00:00 local -> 2020-01-04 05:06:07 local = 3 days, 5h, 6m, 7s
  const targetNow = new Date(2020, 0, 4, 5, 6, 7, 0).getTime();
  const res = getFriendshipCounter('2020-01-01', targetNow);
  assert.equal(res.days, 3);
  assert.equal(res.hours, 5);
  assert.equal(res.minutes, 6);
  assert.equal(res.seconds, 7);

  // Ticks forward by 1 second
  const nextTick = getFriendshipCounter('2020-01-01', targetNow + 1000);
  assert.equal(nextTick.seconds, 8);
  assert.equal(nextTick.totalSeconds, res.totalSeconds + 1);
});

test('formatFinalLetterBody removes duplicate trailing signature matching myName', () => {
  const cleaned = formatFinalLetterBody(CONFIG.finalLetter, CONFIG.myName);
  assert.ok(cleaned.length > 40);
  assert.equal(cleaned.endsWith(`— ${CONFIG.myName}`), false);

  const untouched = formatFinalLetterBody('Happy birthday legend!', 'Sam');
  assert.equal(untouched, 'Happy birthday legend!');
});

test('getClotheslineSlots lays out 8 photos in 2 rows on mobile and 1 row on desktop with center sag', () => {
  const mobile = getClotheslineSlots(CONFIG.photos.length, true);
  assert.equal(mobile.length, 8);
  assert.equal(mobile[0].row, 0);
  assert.equal(mobile[4].row, 1);
  assert.ok(mobile[1].sagPx > mobile[0].sagPx);

  const desktop = getClotheslineSlots(CONFIG.photos.length, false);
  assert.equal(desktop.length, 8);
  assert.ok(desktop.every((s) => s.row === 0));
  assert.ok(desktop[3].sagPx > desktop[0].sagPx);
});

test('splitHeadingIntoWordLetters preserves word boundaries and all characters', () => {
  const words = splitHeadingIntoWordLetters(`Happy Birthday ${CONFIG.friendName}!`);
  assert.equal(words.length, 3);
  assert.deepEqual(words[0], ['H', 'a', 'p', 'p', 'y']);
  assert.equal(words[2].join(''), `${CONFIG.friendName}!`);
});

test('buildWishBackTemplate includes both friendName and myName warmly', () => {
  const text = buildWishBackTemplate(CONFIG.myName, CONFIG.friendName);
  assert.ok(text.includes(CONFIG.myName));
  assert.ok(text.includes(CONFIG.friendName));
});
