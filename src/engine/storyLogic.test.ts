import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONFIG } from '../config';
import {
  chapters,
  resolveBirthday,
  scenery,
  nextResolution,
  profiles,
  progress,
  burstDirection,
} from './storyLogic';
import { diary } from './diary';

test('birthday validation retains the original date and inclusive year limits', () => {
  for (const [input, expected] of [
    ['09121940', '1940-12-09'],
    ['09122026', '2026-12-09'],
    [' 09122005 ', '2005-12-09'],
  ])
    assert.equal(resolveBirthday(input, 2026), expected);
  for (const bad of ['09121939', '09122027', '09092005', '09122x05', '091220050', ''])
    assert.equal(resolveBirthday(bad, 2026), null);
});
test('eight playable chapters, wish comes before the cake and diary is intact', () => {
  assert.equal(new Set(chapters.map((c) => c[0])).size, 8);
  assert.equal(chapters[3][0], 'wish');
  assert.equal(chapters[4][0], 'cake-ceremony');
  assert.equal(diary.length, 5);
  assert.equal(diary.at(-1)?.tag, 'Treat Pending');
});
test('all served personal assets exist with their exact filename case and original contents', () => {
  const people = [CONFIG.friendName, ...CONFIG.friendsMessages.map((f) => f.name), 'Ajay'];
  const urls = [
    ...people.map((n) => '/people/' + n.toLowerCase() + '.PNG'),
    ...CONFIG.photos.map((p) => p.url),
    '/memories/ours.jpeg',
  ];
  for (const url of urls) {
    const [, dir, file] = url.split('/');
    assert.ok(readdirSync('public/' + dir).includes(file));
    const original = readdirSync('Images').find((f) => f.toLowerCase() === file.toLowerCase());
    assert.ok(original);
    assert.ok(readFileSync('Images/' + original).equals(readFileSync('public' + url)));
  }
  assert.ok(readFileSync('public' + CONFIG.musicUrl).length > 0);
  for (const name of chapters.flatMap(([, , world]) => [0.45, 0.8, 1.7].map((a) => scenery(world, a))))
    assert.equal(readFileSync('public/worlds/' + name + '.webp').toString('ascii', 8, 12), 'WEBP');
});
test('Ultra is fixed and dense portrait displays retain a sharp rendering floor', () => {
  assert.deepEqual(Object.keys(profiles), ['ultra']);
  assert.equal(nextResolution(1.6, 50, 2.5), 1.6);
  assert.equal(nextResolution(1, 50, 1), 1);
  assert.equal(nextResolution(1.98, 12, 2), 2);
  assert.equal(scenery('sky', 390 / 844), 'sky-tall');
  assert.equal(scenery('hall', 390 / 844), 'pavilion');
  assert.equal(scenery('gate', 768 / 1024), 'portrait');
  for (const [, , world] of chapters) assert.equal(scenery(world, 1.4), world);
  assert.ok(readFileSync('public/avatar.webp').length > 0);
});
test('camera easing clamps to the shot and has a monotone envelope', () => {
  assert.equal(progress(0, 1, 3), 0);
  assert.equal(progress(5, 1, 3), 1);
  for (let i = 0; i < 50; i++) assert.ok(progress((i + 1) / 10, 1, 3) >= progress(i / 10, 1, 3));
});
test('shell distributions are distinct, bounded and symmetric for a heart', () => {
  for (let pattern = 0; pattern < 4; pattern++)
    for (let i = 0; i < 120; i++) {
      const p = burstDirection(pattern, i, 120);
      assert.ok(p.every((d) => Number.isFinite(d) && Math.abs(d) < 1.2));
      if (pattern === 0) assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-6);
      if (pattern === 3) assert.ok(Math.abs(p[0] + burstDirection(3, 120 - i, 120)[0]) < 1e-6);
    }
});
