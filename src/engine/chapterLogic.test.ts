import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../config';
import {
  capPixelRatio,
  clampChapterIndex,
  formatBirthdaySubtitle,
  formatDateFriendly,
  getInitialChapterFromSearch,
  getParticleBudget,
  getPhotoFallbackStyle,
  getYearsOfFriendship,
  normalizeSampledPoints,
} from './chapterLogic';

test('CONFIG contains all required editable fields with expected counts', () => {
  assert.equal(CONFIG.friendName, 'Tammana');
  assert.equal(CONFIG.myName, 'Me');
  assert.equal(CONFIG.birthdayDate, '2000-01-01');
  assert.equal(CONFIG.friendsSince, '2018-06-01');
  assert.equal(CONFIG.openingLines.length, 4);
  assert.equal(CONFIG.photos.length, 8);
  assert.equal(CONFIG.friendsMessages.length, 6);
  assert.equal(CONFIG.reasons.length, 7);
  assert.ok(CONFIG.finalLetter.length > 20);
  assert.equal(typeof CONFIG.musicUrl, 'string');

  CONFIG.photos.forEach((photo, idx) => {
    assert.equal(photo.url, `https://picsum.photos/seed/friend${idx + 1}/600/800`);
    assert.ok(photo.caption.length > 0);
    assert.ok(getPhotoFallbackStyle(photo).includes('linear-gradient'));
  });
});

test('capPixelRatio caps GPU DPR at 2 and software WebGL at 1', () => {
  assert.equal(capPixelRatio(3, false), 2);
  assert.equal(capPixelRatio(2, false), 2);
  assert.equal(capPixelRatio(1.5, false), 1.5);
  assert.equal(capPixelRatio(0.5, false), 1);
  assert.equal(capPixelRatio(3, true), 1);
});

test('getParticleBudget returns phone-friendly counts under 640px', () => {
  const mobile = getParticleBudget(390);
  const desktop = getParticleBudget(1440);
  assert.ok(mobile.gateStars < desktop.gateStars);
  assert.ok(mobile.universeTextStars + mobile.universeTunnelStars <= 1600);
  assert.ok(desktop.universeTextStars >= 1000);
});

test('chapter clamping and search param resolution work reliably', () => {
  assert.equal(clampChapterIndex(-3, 4), 0);
  assert.equal(clampChapterIndex(10, 4), 3);
  assert.equal(clampChapterIndex(2, 4), 2);

  assert.equal(getInitialChapterFromSearch('', 4), 0);
  assert.equal(getInitialChapterFromSearch('?autostart=1', 4), 1);
  assert.equal(getInitialChapterFromSearch('?chapter=2', 4), 2);
  assert.equal(getInitialChapterFromSearch('?chapter=99', 4), 3);
});

test('date formatting avoids timezone drift and builds Chapter 2 subtitle', () => {
  assert.equal(formatDateFriendly('2000-01-01'), 'January 1, 2000');
  assert.equal(formatDateFriendly('1998-12-25'), 'December 25, 1998');
  assert.equal(formatDateFriendly('Jan 1st'), 'Jan 1st');
  assert.equal(formatBirthdaySubtitle('2000-01-01'), 'A star was born on January 1, 2000');

  assert.equal(getYearsOfFriendship('2018-06-01', new Date(Date.UTC(2026, 11, 1))), 8);
  assert.equal(getYearsOfFriendship('2018-06-01', new Date(Date.UTC(2026, 4, 15))), 7);
});

test('normalizeSampledPoints centers, flips Y-axis, and fits within world bounds', () => {
  const raw = [
    { x: 10, y: 10 },
    { x: 110, y: 10 },
    { x: 110, y: 60 },
    { x: 10, y: 60 },
  ];
  const points = normalizeSampledPoints(raw, 4, 10, 4);
  assert.equal(points.length, 4);

  for (const pt of points) {
    assert.ok(Math.abs(pt.x) <= 5.001, `x out of bounds: ${pt.x}`);
    assert.ok(Math.abs(pt.y) <= 2.001, `y out of bounds: ${pt.y}`);
    assert.ok(Math.abs(pt.z) <= 0.5, `z jitter out of bounds: ${pt.z}`);
  }
  // Top canvas point (y=10) should map to positive 3D Y
  assert.ok(points[0].y > 0);
  // Bottom canvas point (y=60) should map to negative 3D Y
  assert.ok(points[2].y < 0);
});
