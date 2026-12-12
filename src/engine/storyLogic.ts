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
  low: { dpr: 1, scale: 0.46, shadow: 0, samples: 0 },
  medium: { dpr: 1.25, scale: 0.68, shadow: 512, samples: 0 },
  high: { dpr: 1.65, scale: 1, shadow: 1024, samples: 2 },
  ultra: { dpr: 2, scale: 1.45, shadow: 2048, samples: 4 },
};
export type Quality = keyof typeof profiles;
export function deviceLevel(software: boolean, cores: number, phone: boolean): Quality {
  if (software || cores <= 2) return 'low';
  if (phone || cores <= 6) return 'medium';
  return 'high';
}
export function nextResolution(current: number, avgMs: number, ceiling: number) {
  if (avgMs > 29) return Math.max(0.62, current * 0.85);
  if (avgMs < 18) return Math.min(ceiling, current + 0.08);
  return current;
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
