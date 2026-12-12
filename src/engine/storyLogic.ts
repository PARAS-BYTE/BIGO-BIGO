export const chapters = [
  ['gate', 'guide', 'gate'],
  ['opening-lines', 'typing', 'garden'],
  ['enter-universe', 'warp', 'sky'],
  ['wish', 'wish', 'sky'],
  ['cake-ceremony', 'lights', 'hall'],
  ['cake-distribution', 'distributing', 'hall'],
  ['garden-of-happiness', 'lantern', 'garden'],
  ['a-memory-forever', 'photo-string', 'gate'],
] as const;

export function resolveBirthday(value: string, year = new Date().getFullYear()) {
  const match = /^0912(\d{4})$/.exec(value.trim());
  if (!match || +match[1] < 1940 || +match[1] > year) return null;
  return match[1] + '-12-09';
}
export function opening(name: string) {
  return [
    ['Hey ' + name, 'I really like your name btw!'],
    ['Today is yours.'],
    ['Happy Birthday ' + name + '! 🗣️', 'Send'],
    ['That’s what I was going to do.'],
    ['But then I stopped.'],
    ['I realised, I wanted to do something special.'],
    ['Because,', 'You are so special.'],
    ['SO', 'It took a few tries.'],
    ['Build. Break. Fix. Repeat.'],
    ['I wanted it to feel like you.'],
  ];
}
export const profiles = {
  ultra: { dpr: 2.5, scale: 1.45, shadow: 2048, samples: 4 },
};
type World = (typeof chapters)[number][2];
const tall = { gate: 'arch-tall', sky: 'sky-tall', hall: 'pavilion', garden: 'lake-tall' };
const tablet = { gate: 'portrait', sky: 'sky-tall', hall: 'hall-tall', garden: 'garden-tall' };
export function scenery(world: World, aspect: number) {
  if (aspect >= 1) return world;
  return (aspect < 0.65 ? tall : tablet)[world];
}
// Keep the full geometry, shadow and particle budgets even when fill rate is limited.
export function nextResolution(current: number, avgMs: number, ceiling: number) {
  const floor = Math.min(1.6, ceiling);
  if (avgMs > 32) return Math.max(floor, current * 0.9);
  if (avgMs < 19) return Math.min(ceiling, current + 0.1);
  return Math.min(ceiling, Math.max(floor, current));
}
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function ease(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
export function progress(t: number, from: number, duration: number) {
  return ease((t - from) / duration);
}
export function burstDirection(pattern: number, i: number, n: number) {
  const a = (2 * Math.PI * i) / n,
    z = 1 - ((i + 0.5) * 2) / n;
  if (pattern === 3)
    return [
      Math.sin(a) ** 3,
      (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16,
      0.06 * Math.cos(3 * a),
    ];
  if (pattern === 2) return [Math.cos(a), Math.sin(a), Math.sin(6 * a) * 0.32];
  const r = Math.sqrt(1 - z * z),
    angle = i * 2.39996323;
  return [r * Math.cos(angle), pattern === 1 ? 0.4 + 0.68 * z : z, r * Math.sin(angle)];
}
